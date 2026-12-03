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
import { AGENT_MEMORY_SECTION_ORDER, MEMORY_SECTION_ORDER, PROMPTS_SECTION_ORDER } from '../lib/section-orders.js'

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

test('sits after the host stable prefix and before every volatile memory section', () => {
  const section = createPtcDeclarationSection({ retainsState: () => true })
  assert.equal(section.order, PTC_DECLARATION_SECTION_ORDER)
  assert.ok(PTC_DECLARATION_SECTION_ORDER > 10200, '宿主固定段止于 10200，必须排在其后')
  assert.ok(
    PTC_DECLARATION_SECTION_ORDER < AGENT_MEMORY_SECTION_ORDER &&
      AGENT_MEMORY_SECTION_ORDER < PROMPTS_SECTION_ORDER &&
      PROMPTS_SECTION_ORDER < MEMORY_SECTION_ORDER,
    '正文恒定段排最前：用户改记忆/提示词不会冲掉它的缓存前缀',
  )
})

test('the text names the three real failure shapes', () => {
  const text = PTC_DECLARATION_SECTION_TEXT
  assert.ok(text.includes('## 保留环境里的变量重复声明'), '有短标题作段边界')
  assert.ok(/let/.test(text) && /const/.test(text) && /class/.test(text), '点名受影响的三类声明')
  assert.ok(text.includes('result') && text.includes('data'), '点名通用短名这个高频诱因')
  assert.ok(text.includes('上次中途抛错'), '覆盖「报错了但声明已生效」')
  assert.ok(text.includes('初始化失败'), '覆盖「名字被永久占位」')
  assert.ok(text.includes('_error'), '点名 _ / _error 这两个预占名')
})

test('the recovery guidance leads with block scoping and marks the dead ends', () => {
  const text = PTC_DECLARATION_SECTION_TEXT
  const block = text.indexOf('块作用域')
  const rename = text.indexOf('换名')
  const varDecl = text.indexOf('改用 `var`')
  assert.ok(block > 0 && rename > block && varDecl > rename, '优先级顺序：块作用域 > 换名 > var')
  assert.ok(text.includes('IIFE'), '给出可直接抄的 IIFE 形态')
  assert.ok(text.includes('行不通的做法'), '明确列出无效路径，避免反复试错')
  assert.ok(text.includes('void name'), 'void 释放词法名无效')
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
