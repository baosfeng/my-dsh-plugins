/**
 * dsh-my-memory — PTC 重复声明提示注入测试。
 *
 * 钉死三条：① 只在 ptcRuntime.retainsState 为 true 时输出正文，其余模式空串；
 * ② section 名固定字面量、排位在宿主固定段之后且不抢占记忆段；
 * ③ 正文给出的是**可执行**的自救路径（块作用域优先），不是空泛提醒。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  PTC_DECLARATION_SECTION_NAME,
  PTC_DECLARATION_SECTION_ORDER,
  PTC_DECLARATION_SECTION_TEXT,
  createPtcDeclarationSection,
} from '../lib/ptc-declaration.js'
import {
  AGENT_MEMORY_SECTION_ORDER,
  LANGUAGE_ANCHOR_SECTION_ORDER,
  MEMORY_SECTION_ORDER,
  PROMPTS_SECTION_ORDER,
} from '../lib/section-orders.js'

test('section name is a fixed literal and interpolate is off', () => {
  const section = createPtcDeclarationSection({ retainsState: () => true })
  assert.equal(section.name, 'dsh-my-memory:ptc-declaration')
  assert.equal(PTC_DECLARATION_SECTION_NAME, 'dsh-my-memory:ptc-declaration')
  assert.equal(section.interpolate, false, '正文含反引号与花括号，不能被宿主当模板解析')
})

test('only the retained-state mode injects: false → empty string, true → full text', () => {
  const off = createPtcDeclarationSection({ retainsState: () => false })
  assert.equal(off.text({}), '', 'per-call / 非 PTC 部署：空串，渲染器丢弃该段，零字节成本')
  const on = createPtcDeclarationSection({ retainsState: () => true })
  assert.equal(on.text({}), PTC_DECLARATION_SECTION_TEXT)
  assert.ok(on.text({}).length > 0)
})

test('retainsState is read per assembly, not captured at registration', () => {
  let retained = false
  const section = createPtcDeclarationSection({ retainsState: () => retained })
  assert.equal(section.text({}), '', '注册时未保留 → 不注入')
  retained = true
  assert.ok(section.text({}).length > 0, '运行时切换后下一轮组装立即生效，无需重注册')
})

test('follows the memory sections and precedes the trailing language anchor', () => {
  const section = createPtcDeclarationSection({ retainsState: () => true })
  assert.equal(section.order, PTC_DECLARATION_SECTION_ORDER)
  assert.ok(PTC_DECLARATION_SECTION_ORDER > MEMORY_SECTION_ORDER, '排在易变记忆段之后')
  assert.ok(PTC_DECLARATION_SECTION_ORDER < LANGUAGE_ANCHOR_SECTION_ORDER, '语言锚点仍是系统提示词最后一段')
  assert.ok(
    PROMPTS_SECTION_ORDER < -1000 &&
      AGENT_MEMORY_SECTION_ORDER > 10200 &&
      AGENT_MEMORY_SECTION_ORDER < MEMORY_SECTION_ORDER,
    '全局提示词仍在第一屏，易变记忆段留在宿主固定段之后',
  )
})

test('the text names the failure shapes that actually cost debugging time', () => {
  const text = PTC_DECLARATION_SECTION_TEXT
  assert.ok(text.includes('## 变量重复声明'), '有短标题作段边界')
  assert.ok(/let/.test(text) && /const/.test(text) && /class/.test(text), '点名受影响的三类声明')
  assert.ok(text.includes('跨调用保留'), '说清为什么会撞：声明跨调用留着')
  assert.ok(
    text.includes('上次的声明已经生效') && text.includes('初始化时就失败'),
    '覆盖最坑的一点：报错的程序已经把名字留下了',
  )
})

test('the recovery guidance leads with block scoping and marks the dead ends', () => {
  const text = PTC_DECLARATION_SECTION_TEXT
  const block = text.indexOf('块作用域')
  const asyncIife = text.indexOf('async () =>')
  const varDecl = text.indexOf('var')
  assert.ok(block > 0 && block < asyncIife, '首选块作用域，且排在退路之前')
  assert.ok(varDecl > block, '`var` 只作为退路出现')
  assert.ok(text.includes('void') && text.includes('delete'), '点名两个放不掉名字的死路')
  assert.ok(!text.includes('换名') && !text.includes('globalThis'), '精简版不再列低价值选项')
})

test('the injected text stays small (it is resident in every system prompt)', () => {
  // 这段每轮常驻：字数直接换 token。曾经 2432 字节，精简到 571；
  // 上限卡在 900 字节，防止后续又把它写胖回去。
  const bytes = Buffer.byteLength(PTC_DECLARATION_SECTION_TEXT)
  assert.ok(bytes < 900, `注入正文必须保持精简，当前 ${bytes} 字节（上限 900）`)
})

test('no plugin attribution or mechanism prose leaks into the model context', () => {
  const text = PTC_DECLARATION_SECTION_TEXT
  assert.ok(!text.includes('dsh-my-memory'), '不写插件名')
  assert.ok(!text.includes('section'), '不写注入机制')
  assert.ok(!text.includes('ptcRuntime'), '不写宿主服务名')
})

test('registration degrades instead of failing apply when the section API throws', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/index.ts', import.meta.url)), 'utf8')
  assert.ok(source.includes('registerPtcDeclarationSection'), 'index.ts 必须真的注册了这段')
  assert.ok(
    /registerPtcDeclarationSection[\s\S]{0,900}catch[\s\S]{0,300}warn/.test(source),
    'section 注册抛错必须降级为 warn，不能打断整个 apply',
  )
})
