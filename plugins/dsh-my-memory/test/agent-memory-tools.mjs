/**
 * dsh-my-memory — agent 记忆写入工具的行为测试（issue #502 改版）。
 *
 * 改版后的契约：注入正文 = 全局层 + 当前项目的每条原文（其他项目不进上下文）；
 * 工具面只剩 agent_memory_save：追加一条，带 replace 时替换该条。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = await mkdtemp(join(tmpdir(), 'dsh-agent-memory-tools-'))
process.env.DSH_HOME = home

process.on('exit', () => {
  void rm(home, { recursive: true, force: true })
})

/** 当前项目的真实前缀（模拟宿主按项目根 hash 生成）。 */
const PROJECT_PREFIX = 'projects/hash123/'

/** 一套真实的工具 + store（每次调用用独立的 DSH_HOME，用例之间互不串数据）。 */
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-agent-memory-tools-case-'))
  process.env.DSH_HOME = dir
  const { createIndexStore } = await import('../lib/agent-memory/index-store.js')
  const { createAgentMemoryStore } = await import('../lib/agent-memory/store.js')
  const { createAgentMemoryTools } = await import('../lib/agent-memory/tools.js')
  const index = createIndexStore({})
  const store = createAgentMemoryStore({ index })
  const tools = createAgentMemoryTools({ store, resolveProjectPrefix: async () => PROJECT_PREFIX })
  return {
    store,
    call: (params) => tools.find((tool) => tool.name === 'agent_memory_save').execute(params, {}),
  }
}

test('工具面只有 agent_memory_save 一个', async () => {
  const { createAgentMemoryTools } = await import('../lib/agent-memory/tools.js')
  const tools = createAgentMemoryTools({ store: {}, resolveProjectPrefix: async () => '' })
  assert.deepEqual(
    tools.map((tool) => tool.name),
    ['agent_memory_save'],
  )
})

test('默认落到本项目的 decisions.md，追加一条', async () => {
  const { call, store } = await fixture()
  assert.equal(await call({ text: '选 vitest 因为门禁统一' }), 'ok')
  const body = await store.readForPanel(PROJECT_PREFIX + 'decisions.md')
  assert.equal(body, '- 选 vitest 因为门禁统一\n')
})

test('target 可写到 pitfalls / user / feedback', async () => {
  const { call, store } = await fixture()
  assert.equal(await call({ text: '门禁并发会假红', target: 'pitfalls' }), 'ok')
  assert.equal(await call({ text: '回复保持简洁', target: 'user' }), 'ok')
  assert.equal(await call({ text: 'UI 先出原型再实现', target: 'feedback' }), 'ok')
  assert.equal(await store.readForPanel(PROJECT_PREFIX + 'pitfalls.md'), '- 门禁并发会假红\n')
  assert.equal(await store.readForPanel('user.md'), '- 回复保持简洁\n')
  assert.equal(await store.readForPanel('feedback.md'), '- UI 先出原型再实现\n')
})

test('replace 替换那条原文而不是新增（纠正的落点）', async () => {
  const { call, store } = await fixture()
  assert.equal(await call({ text: '门禁会假红' }), 'ok')
  assert.equal(await call({ text: '门禁并发时会假红', replace: '门禁会假红' }), 'ok')
  const body = await store.readForPanel(PROJECT_PREFIX + 'decisions.md')
  assert.equal(body, '- 门禁并发时会假红\n')
})

test('replace 未命中时按新增处理（不静默丢弃这次写入）', async () => {
  const { call, store } = await fixture()
  assert.equal(await call({ text: '第一条' }), 'ok')
  assert.equal(await call({ text: '第二条', replace: '不存在的原文' }), 'ok')
  const body = await store.readForPanel(PROJECT_PREFIX + 'decisions.md')
  assert.equal(body, '- 第一条\n- 第二条\n')
})

test('text 为空或缺失时拒绝，绝不空写', async () => {
  const { call } = await fixture()
  assert.match(await call({}), /text 不能为空/)
  assert.match(await call({ text: '   ' }), /text 不能为空/)
})

test('多行 text 压成一行（一条只写一件事）', async () => {
  const { call, store } = await fixture()
  assert.equal(await call({ text: '第一段\n第二段' }), 'ok')
  const body = await store.readForPanel(PROJECT_PREFIX + 'decisions.md')
  assert.equal(body, '- 第一段 第二段\n')
})

test('写入成功只回 ok，不回显正文', async () => {
  const { call } = await fixture()
  assert.equal(await call({ text: '记住这句' }), 'ok')
})
