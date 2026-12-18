/**
 * dsh-my-memory — system-prompt injection tests: the section registration
 * (name/order), the provider text evaluated per assembly, **全量注入**, and
 * the maxDescLength cap.
 *
 * 全量注入的语义：每一条全局记忆都进系统提示词，不评分、不按条数截断——
 * 曾经的 top-N 与「恒定」通道都已删除，这里断言它们不会偷偷回来。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createMemorySection, renderMemorySection, truncateDesc } from '../lib/prompt.js'
import { DEFAULT_MAX_DESC_LENGTH } from '../lib/memory-text.js'
import { MEMORY_SECTION_ORDER } from '../lib/section-orders.js'

/** 会话快照会落盘：所有测试都跑在临时 DSH_HOME 上，不写用户真实 ~/.dsh。 */
const home = mkdtempSync(join(tmpdir(), 'dsh-prompt-'))
process.env.DSH_HOME = home
process.on('exit', () => rmSync(home, { recursive: true, force: true }))

/** A fake global store with a fixed item list. */
function fakeStore(items) {
  return { list: () => items }
}

test('section registration: stable name, order after the host stable prefix, provider text', () => {
  const section = createMemorySection(fakeStore([]), {})
  assert.equal(section.name, 'dsh-my-memory', 'section name stable')
  assert.equal(section.order, MEMORY_SECTION_ORDER)
  // 缓存前缀纪律（section-orders.ts）：宿主固定段止于 10200，易变的记忆段必须在其后。
  assert.ok(section.order > 10200, `memory section sits after the host stable prefix: ${section.order}`)
  assert.equal(typeof section.text, 'function', 'text is a provider evaluated per assembly')
  assert.equal(section.text({}), '', 'empty memory renders an empty section (dropped by renderPrompt)')
})

test('section disables host interpolation: {{...}} in a memory stays literal (regression)', () => {
  const section = createMemorySection(
    fakeStore([{ id: 'a', desc: '模板写法 {{title}} 原样记录', createdAt: 1, updatedAt: 2 }]),
    {},
  )
  assert.equal(section.interpolate, false, 'memory text is user data, never a prompt template')
  assert.ok(section.text({}).includes('{{title}}'), 'double braces survive verbatim')
})

test('injected text carries the global memories the agent must carry', () => {
  const section = createMemorySection(
    fakeStore([
      { id: 'a', desc: '回复使用中文', createdAt: 1, updatedAt: 2 },
      { id: 'b', desc: '代码注释用中文', createdAt: 1, updatedAt: 2 },
    ]),
    {},
  )
  const text = section.text({})
  assert.ok(text.includes('用户记忆（全局'), 'section header present')
  assert.ok(text.includes('回复使用中文'), 'first memory injected')
  assert.ok(text.includes('代码注释用中文'), 'second memory injected')
  assert.ok(text.includes('dsh-my-memory'), 'plugin attribution present')
})

test('every global memory is injected: no count cap, no scoring (全量注入)', () => {
  // 20 条新条目 + 1 条一年没更新的老条目：一条都不能少。
  const stale = { id: 'stale', desc: '禁止创建 goal 任务', createdAt: 1, updatedAt: 1 }
  const fresh = Array.from({ length: 20 }, (_, index) => ({
    id: 'm' + index,
    desc: '记忆' + index,
    createdAt: 1_800_000_000_000 - index,
    updatedAt: 1_800_000_000_000 - index,
  }))
  const section = createMemorySection(fakeStore([stale, ...fresh]), {})
  const text = section.text({})
  assert.ok(text.includes('禁止创建 goal 任务'), 'the oldest memory still gets injected (no recency scoring)')
  for (const item of fresh) {
    assert.ok(text.includes(item.desc), `${item.id} injected — the list is never truncated`)
  }
  const lines = text.split('\n').slice(1)
  assert.equal(lines.length, 21, 'one line per memory, nothing dropped')
})

test('an outdated hard constraint is never squeezed out (the failure this design removes)', () => {
  // 曾经的真实失效：两条 44/51 天未更新的硬约束因时效衰减落选。
  const old = { id: 'old', desc: '必须使用知识图谱代替 grep', createdAt: 1, updatedAt: 1 }
  const recent = { id: 'new', desc: '回复保持简洁', createdAt: 2, updatedAt: 2 }
  const text = renderMemorySection([old, recent], { maxDescLength: 200 })
  assert.ok(text.includes('必须使用知识图谱代替 grep'), 'hard constraint from long ago still injected')
  assert.ok(text.includes('回复保持简洁'), 'recent memory injected too')
})

test('maxDescLength truncates one memory desc', () => {
  const section = createMemorySection(fakeStore([{ id: 'a', desc: 'x'.repeat(300), createdAt: 1, updatedAt: 2 }]), {
    maxDescLength: 50,
  })
  const text = section.text({})
  assert.ok(text.includes('x'.repeat(50)), 'keeps the head up to the cap')
  assert.ok(text.includes('…'), 'truncation marker present')
  assert.ok(!text.includes('x'.repeat(51)), 'beyond the cap is cut')
})

test('invalid config values fall back to the defaults', () => {
  const section = createMemorySection(fakeStore([{ id: 'a', desc: 'y'.repeat(500), createdAt: 1, updatedAt: 2 }]), {
    maxDescLength: -1,
  })
  const text = section.text({})
  // 上限取常量而不是硬编码数字：改默认值时测试必须跟着动，而不是静默漂移。
  assert.ok(text.includes('y'.repeat(DEFAULT_MAX_DESC_LENGTH)), 'default cap applied')
  assert.ok(!text.includes('y'.repeat(DEFAULT_MAX_DESC_LENGTH + 1)), 'beyond the default cap is cut')
})

test('junk items are skipped without breaking the section', () => {
  const section = createMemorySection(fakeStore([null, 'junk', { id: 'a', desc: '' }, { id: 'b', desc: '有效' }]), {})
  const text = section.text({})
  assert.ok(text.includes('有效'), 'well-formed item injected')
  assert.equal(text.split('\n').length, 2, 'one header + one entry')
})

test('truncateDesc keeps short descs untouched', () => {
  assert.equal(truncateDesc('短', 200), '短')
  assert.equal(truncateDesc('abc', 3), 'abc')
  assert.equal(truncateDesc('abcd', 3), 'abc…')
})

test('truncateDesc cuts at the sentence boundary, never mid-sentence (issue #105)', () => {
  const desc = '回复必须使用中文。代码注释也要中文。'
  const cut = truncateDesc(desc, 10)
  assert.equal(cut, '回复必须使用中文。', 'keeps the whole first sentence')
  assert.ok(!cut.includes('代码'), 'second sentence dropped at the boundary')
})

test('injection prefers the summary (first sentence) for long multi-sentence descs (issue #105)', () => {
  const desc = '第一条很长的记忆描述。第二条解释性话语不应该注入。第三条也不需要。'
  const section = createMemorySection(fakeStore([{ id: 'a', desc, createdAt: 1, updatedAt: 2 }]), {
    maxDescLength: 30,
  })
  const text = section.text({})
  assert.ok(text.includes('第一条很长的记忆描述。'), 'first sentence injected whole')
  assert.ok(!text.includes('第二条'), 'explanation sentences not injected')
  assert.ok(!text.includes('第三条'), 'later sentences not injected')
})

test('renderMemorySection renders every item it is given, in list order', () => {
  const items = [
    { id: 'a', desc: '第一条', createdAt: 1, updatedAt: 2 },
    { id: 'b', desc: '第二条', createdAt: 1, updatedAt: 3 },
  ]
  const text = renderMemorySection(items, { maxDescLength: 200 })
  assert.ok(text.includes('第一条'))
  assert.ok(text.includes('第二条'))
  assert.ok(text.indexOf('第一条') < text.indexOf('第二条'), 'store order preserved (newest first)')
  assert.equal(renderMemorySection([], { maxDescLength: 200 }), '', 'empty list → empty text')
})

test('全局记忆按会话冻结：会话中途修改不广播，新建会话才读新内容', () => {
  let items = [{ id: 'a', desc: '会话开始时的一条', createdAt: 1, updatedAt: 2 }]
  const section = createMemorySection({ list: () => items }, {})
  const agent = { id: 'session-a' }

  const first = section.text({ agent })
  assert.ok(first.includes('会话开始时的一条'))

  items = [
    { id: 'a', desc: '会话开始时的一条', createdAt: 1, updatedAt: 2 },
    { id: 'b', desc: '会话中途保存的新记忆', createdAt: 1, updatedAt: 3 },
  ]
  assert.equal(section.text({ agent }), first, '同一会话反复组装仍是首轮快照，不追加 system 更新')

  const fresh = section.text({ agent: { id: 'session-b' } })
  assert.ok(fresh.includes('会话中途保存的新记忆'), '新会话读取最新全局记忆')
})

test('会话快照落盘：同一 sessionId 重启后仍用首轮文本，新会话读新内容', () => {
  let items = [{ id: 'a', desc: '落盘前的初始记忆', createdAt: 1, updatedAt: 2 }]
  const before = createMemorySection({ list: () => items }, {})
  const first = before.text({ agent: { id: 'persist-global-session' } })
  assert.match(first, /落盘前的初始记忆/)

  items = [
    { id: 'a', desc: '落盘前的初始记忆', createdAt: 1, updatedAt: 2 },
    { id: 'b', desc: '重启后新写入的记忆', createdAt: 1, updatedAt: 3 },
  ]
  // 新实例 = 新进程（WeakMap 已清空）；同一 sessionId 仍应读回首轮落盘快照。
  const after = createMemorySection({ list: () => items }, {})
  assert.equal(after.text({ agent: { id: 'persist-global-session' } }), first)
  assert.match(after.text({ agent: { id: 'persist-global-fresh' } }), /重启后新写入的记忆/)
})
