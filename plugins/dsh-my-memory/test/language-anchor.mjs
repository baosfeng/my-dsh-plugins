/**
 * dsh-my-memory — 语言锚点注入测试。
 *
 * 钉死：① 固定字面量名 + 首（-1200）/ 尾（10230，PTC 之后）各一份；
 * ② 正文取自全局提示词 store 的 builtin:think-zh（只换通道、不复制文案）；
 * ③ 停用/删除即空串，渲染器丢弃、零字节；④ provider 读内存态、下一轮即生效。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import {
  LANGUAGE_ANCHOR_BUILTIN,
  LANGUAGE_ANCHOR_FRONT_SECTION_NAME,
  LANGUAGE_ANCHOR_SECTION_NAME,
  createLanguageAnchorSection,
} from '../lib/language-anchor.js'
import {
  LANGUAGE_ANCHOR_FRONT_SECTION_ORDER,
  LANGUAGE_ANCHOR_SECTION_ORDER,
  PTC_DECLARATION_SECTION_ORDER,
} from '../lib/section-orders.js'

/** 假 store：list() 返回固定数组（与真实 store 同契约）。 */
function fakeStore(items) {
  return { list: () => items }
}

/** 一条全局提示词条目。 */
function prompt(id, text, enabled = true, builtin) {
  return { id, title: id, text, enabled, order: 10, builtin, createdAt: 0, updatedAt: 0 }
}

/** 种子条目（与 prompts-store 的 builtin:think-zh 同形）。 */
function seed(text, enabled = true) {
  return prompt('gp-seed-think-zh', text, enabled, LANGUAGE_ANCHOR_BUILTIN)
}

test('section name is a fixed literal, order trails the whole prompt', () => {
  const section = createLanguageAnchorSection(fakeStore([]), {})
  assert.equal(section.name, 'dsh-my-memory:language-anchor')
  assert.equal(LANGUAGE_ANCHOR_SECTION_NAME, 'dsh-my-memory:language-anchor')
  assert.equal(section.order, LANGUAGE_ANCHOR_SECTION_ORDER)
  assert.ok(section.order > PTC_DECLARATION_SECTION_ORDER, '语言锚点是系统提示词最后一段')
  assert.ok(section.order > 10200, '排在宿主固定段之后，紧贴对话历史')
  assert.equal(section.interpolate, false, '正文是用户数据，不能被宿主当模板解析')
})

test('front anchor shares the body with a distinct name and sits before everything', () => {
  const body = '## 输出语言规则\n\n思考过程必须使用简体中文。'
  const store = fakeStore([seed(body)])
  const end = createLanguageAnchorSection(store, {})
  const front = createLanguageAnchorSection(
    store,
    {},
    {
      name: LANGUAGE_ANCHOR_FRONT_SECTION_NAME,
      order: LANGUAGE_ANCHOR_FRONT_SECTION_ORDER,
    },
  )
  assert.notEqual(front.name, end.name, '首尾 section 不能同名（宿主按 name 去重）')
  assert.equal(front.name, 'dsh-my-memory:language-anchor-prefix')
  assert.equal(front.order, LANGUAGE_ANCHOR_FRONT_SECTION_ORDER)
  assert.ok(front.order < 0 && front.order < end.order, '前置锚点排在系统提示词最前')
  assert.equal(front.text({}), end.text({}), '首尾同一份正文')
  assert.equal(front.interpolate, false)
  assert.equal(front.replacement, `以下内容替换早先来自 ${front.name} 的指令。`)
  assert.equal(end.order, LANGUAGE_ANCHOR_SECTION_ORDER)
})

test('carries the builtin:think-zh body from the prompts store', () => {
  const body = '## 输出语言规则\n\n思考过程必须使用简体中文。'
  const section = createLanguageAnchorSection(fakeStore([seed(body)]), {})
  assert.ok(section.text({}).startsWith(body.trim()), '正文逐字来自全局提示词条目')
})

test('text is stable across assemblies (no per-step system update / no reassertion cost)', () => {
  const body = '## 输出语言规则\n\n思考过程必须使用简体中文。'
  const section = createLanguageAnchorSection(fakeStore([seed(body)]), {})
  const first = section.text({})
  const second = section.text({})
  assert.equal(first, second, '文本恒定：宿主不会每步追加 system 更新')
  assert.equal(first, body.trim(), '只返回正文，不附加序号/时间戳')
  assert.ok(!first.includes('重申'))
})

test('disabled → empty; re-enabling returns to the body', () => {
  const items = [seed('规则', false)]
  const section = createLanguageAnchorSection(fakeStore(items), {})
  assert.equal(section.text({}), '')
  items[0] = seed('规则', true)
  assert.equal(section.text({}), '规则')
})

test('disabled / deleted / missing entry → empty string (zero cost)', () => {
  assert.equal(createLanguageAnchorSection(fakeStore([]), {}).text({}), '', '没有该条 → 空串')
  assert.equal(createLanguageAnchorSection(fakeStore([seed('规则', false)]), {}).text({}), '', '停用 → 空串')
  assert.equal(createLanguageAnchorSection(fakeStore([seed('   ')]), {}).text({}), '', '空白正文 → 空串')
})

test('does not hijack an unrelated prompt entry', () => {
  const other = prompt('p1', '别的规则')
  assert.equal(createLanguageAnchorSection(fakeStore([other]), {}).text({}), '', '只认 builtin 标识，不按标题猜')
})

test('provider reads the live store: edits apply on the next assembly', () => {
  const items = [seed('旧的中文要求')]
  const section = createLanguageAnchorSection(fakeStore(items), {})
  assert.ok(section.text({}).includes('旧的中文要求'))
  items[0] = { ...items[0], text: '新的中文要求' }
  assert.ok(section.text({}).includes('新的中文要求'), '设置页改完下一轮生效，无需重新注册')
  assert.ok(!section.text({}).includes('旧的中文要求'))
  items.length = 0
  assert.equal(section.text({}), '', '删除条目后回到空串')
})

test('maxLength still guards an oversized body', () => {
  const section = createLanguageAnchorSection(fakeStore([seed('y'.repeat(50))]), { maxLength: 10 })
  assert.ok(section.text({}).includes('y'.repeat(10) + '…'))
  assert.ok(!section.text({}).includes('y'.repeat(11)))
})
