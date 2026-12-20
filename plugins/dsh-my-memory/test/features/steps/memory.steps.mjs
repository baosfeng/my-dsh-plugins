/**
 * Step definitions for dsh-my-memory Gherkin acceptance tests.
 * Boots the plugin against a mocked ctx per scenario (fresh world), drives
 * the /my-memory/api routes through it, and inspects the system-prompt
 * section and the memory_query tool — mirroring test/host-api.mjs,
 * test/prompt.mjs and test/tool.mjs.
 */
import { When, Then, After, Before, setWorldConstructor } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { dirSync } from 'tmp'
import { apply } from '../../../lib/index.js'

class World {
  constructor() {
    this.dir = dirSync({ unsafeCleanup: true, prefix: 'dmm-feature-' }).name
    process.env.DSH_HOME = this.dir
    this.apiHolder = captureRoute('/my-memory/api')
    this.sections = []
    this.tools = []
    this.events = []
    this.lastResponse = null
    this.lastSectionText = ''
    this.lastToolValue = null
    this.lastSaveValue = null
    this.lastAsk = null
    this.saveApproval = undefined
    this.policy = 'ask'
    this.sessionId = undefined
    this.lastDesc = ''
    this.ready = this.boot()
  }

  async boot(config) {
    const ctx = {
      logger: { info: () => {}, warn: () => {} },
      webRuntime: { trustedHosts: [] },
      webServer: {
        register: (route) => {
          this.apiHolder.set(route)
          return () => {}
        },
      },
      sessions: {
        get: (id) => (id === 'work-session' ? { header: { cwd: '/work/proj' } } : undefined),
      },
      systemPrompt: {
        section: (section) => {
          this.sections.push(section)
          return () => {}
        },
      },
      tools: {
        register: (tool) => {
          this.tools.push(tool)
          return () => {}
        },
      },
      events: this.events,
      effectCallbacks: [],
      on(name, listener) {
        this.events.push({ name, listener })
      },
      effect(callback) {
        this.effectCallbacks.push({ callback })
        const disposer = callback()
        if (typeof disposer === 'function') this.effectCallbacks.push({ disposer })
        return disposer
      },
    }
    this.ctx = ctx
    await apply(ctx, config ?? this.defaultConfig())
  }

  /** 本次挂载的插件配置（saveApproval 仅在场景显式设置时出现）。 */
  defaultConfig() {
    const config = {}
    if (this.saveApproval !== undefined) config.saveApproval = this.saveApproval
    return config
  }

  /** 设置本会话的审批策略 + saveApproval 并重新挂载（issue #208）。 */
  async setPolicy(sessionId, policy, saveApproval) {
    this.sessionId = sessionId
    this.policy = policy
    this.saveApproval = saveApproval
    this.events.length = 0
    this.sections.length = 0
    this.tools.length = 0
    await this.boot()
  }

  /** 本会话的假 session（宿主 Session 的 seq + eventAt 契约，issue #208）。 */
  session() {
    const events = [{ type: 'approval/policy', data: { policy: this.policy } }]
    return { seq: events.length, eventAt: (index) => events[index] }
  }

  /** 工具调用载荷（带 agent/session；未设置会话时为空对象）。 */
  defaultExec() {
    return this.sessionId === undefined ? {} : { agent: { id: this.sessionId, session: this.session() } }
  }

  async callRoute(method, url, body) {
    const route = this.apiHolder.get()
    assert.ok(route, 'route registered')
    const res = makeResponse()
    await route.handler(makeRequest(method, url, body), res)
    this.lastResponse = {
      status: res._status,
      json: res._body === '' ? null : JSON.parse(res._body),
    }
    return this.lastResponse
  }

  section() {
    return this.sections.find((s) => s.name === 'dsh-my-memory')
  }

  tool() {
    return this.tools.find((t) => t.name === 'memory_query')
  }

  saveTool() {
    return this.tools.find((t) => t.name === 'memory_save')
  }

  deleteTool() {
    return this.tools.find((t) => t.name === 'memory_delete')
  }

  gate() {
    return this.events.find((e) => e.name === 'tools/pre-execute')?.listener
  }

  /** Run the pre-execute gate for one tool call; returns the gate decision. */
  async runGate(name, args, exec) {
    if (this.gate() === undefined) return null
    const payload = { name, arguments: args ?? {}, ...(exec ?? this.defaultExec()) }
    this.lastAsk = await this.gate()(payload, async () => ({ kind: 'allow' }))
    return this.lastAsk
  }

  /** Execute a save tool call after approval; records the returned value. */
  async callSave(args, exec) {
    const tool = this.saveTool()
    assert.ok(tool, 'memory_save tool registered')
    this.lastSaveValue = await tool.execute(args, exec ?? {})
    return this.lastSaveValue
  }

  async callTool(args, exec) {
    this.lastToolValue = await this.tool().execute(args, exec ?? {})
    return this.lastToolValue
  }
}

function captureRoute(prefix) {
  let captured
  return {
    set: (route) => {
      if (route.kind === 'prefix' && route.path === prefix) captured = route
    },
    get: () => captured,
  }
}

function makeResponse() {
  return {
    _status: 0,
    _body: '',
    writeHead(status) {
      this._status = status
    },
    end(body) {
      this._body = body ?? ''
    },
  }
}

function makeRequest(method, url, body) {
  const req = {
    method,
    url,
    headers: {
      host: '127.0.0.1:3080',
      'sec-fetch-site': 'same-origin',
      origin: 'http://127.0.0.1:3080',
    },
    [Symbol.asyncIterator]() {
      const chunks = body === undefined ? [] : [JSON.stringify(body)]
      let i = 0
      return {
        next: () => Promise.resolve(i < chunks.length ? { value: chunks[i++], done: false } : { done: true }),
      }
    },
  }
  return req
}

setWorldConstructor(World)

Before(async function () {
  await this.ready
})

// 落盘是 fire-and-forget 的（防抖 timer → 异步 writeFile+rename 串行链），写链没结清就
// 删除会撞 ENOTEMPTY。交给 Node 内置重试（覆盖 EBUSY/EMFILE/ENFILE/ENOTEMPTY/EPERM，
// 比手写循环只认 ENOTEMPTY/EBUSY 更全），约定见 dsh-shared/test-kit/wait.mjs「清理临时目录」。
After(function () {
  rmSync(this.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
})

// ── 场景 1：写操作必须携带用户同意标记 ──────────────────────────────────
When('提交未携带同意标记的写操作', async function () {
  await this.callRoute('POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '静默写入',
  })
})

Then('接口返回 400', function () {
  assert.equal(this.lastResponse.status, 400)
})

Then('记忆列表为空', async function () {
  const r = await this.callRoute('GET', '/my-memory/api/memory?scope=global')
  assert.deepEqual(r.json.value.items, [])
})

// ── 场景 2：新增/修改/删除全局记忆 ──────────────────────────────────────
When('用户确认新增全局记忆 {string}', async function (desc) {
  await this.callRoute('POST', '/my-memory/api/memory', {
    action: 'add',
    desc,
    confirmed: true,
  })
})

When('查询全局记忆', async function () {
  await this.callRoute('GET', '/my-memory/api/memory?scope=global')
})

Then('全局记忆包含 {string}', async function (desc) {
  // 主动查询（不依赖上一步是否是 GET /memory——写步骤返回的载荷可能不含 items）。
  const r = await this.callRoute('GET', '/my-memory/api/memory?scope=global')
  const items = r.json.value.items
  assert.ok(
    items.some((i) => i.desc === desc),
    `global memory contains ${desc}`,
  )
})

When('用户确认修改该记忆为 {string}', async function (desc) {
  const items = this.lastResponse.json.value.items
  const id = items[0].id
  await this.callRoute('POST', '/my-memory/api/memory', {
    action: 'update',
    id,
    desc,
    confirmed: true,
  })
})

When('用户确认删除该记忆', async function () {
  const items = this.lastResponse.json.value.items
  const id = items[0].id
  await this.callRoute('POST', '/my-memory/api/memory', {
    action: 'delete',
    id,
    confirmed: true,
  })
})

Then('全局记忆为空', function () {
  assert.deepEqual(this.lastResponse.json.value.items, [])
})

Then('全局记忆包含 {string} 且不包含 {string}', async function (present, absent) {
  const r = await this.callRoute('GET', '/my-memory/api/memory?scope=global')
  const items = r.json.value.items
  assert.ok(
    items.some((i) => i.desc === present),
    `global memory contains ${present}`,
  )
  assert.ok(!items.some((i) => i.desc === absent), `global memory excludes ${absent}`)
})

// ── 场景 3：系统提示词注入 ──────────────────────────────────────────────
When('组装系统提示词', function () {
  const section = this.section()
  assert.ok(section, 'dsh-my-memory section registered')
  this.lastSectionText = section.text({})
})

Then('系统提示词包含名为 {string} 的 section', function (name) {
  assert.ok(this.section(), `section ${name} registered`)
})

Then('section 顺序排在宿主固定段之后', function () {
  // 宿主固定段止于 10200（DEPLOYMENT_PERSONA_SUFFIX）。插件段一旦插到它前面，
  // 宿主的路径端点等段就会排到插件数据之后，任何一次编辑都冲掉它们的缓存。
  // 只断言这个不变量，不锁死具体数值——排位会按「恒定在前、易变在后」调整。
  const order = this.section().order
  assert.ok(order > 10200, `memory section sits after the host stable prefix: ${order}`)
})

Then('section 顺序为 {int}', function (order) {
  assert.equal(this.section().order, order)
})

Then('section 文本包含 {string}', function (desc) {
  assert.ok(this.lastSectionText.includes(desc), `section text contains ${desc}`)
})

When('清空全局记忆', async function () {
  const r = await this.callRoute('GET', '/my-memory/api/memory?scope=global')
  for (const item of r.json.value.items) {
    await this.callRoute('POST', '/my-memory/api/memory', {
      action: 'delete',
      id: item.id,
      confirmed: true,
    })
  }
  this.lastSectionText = this.section().text({})
})

Then('section 文本为空', function () {
  assert.equal(this.lastSectionText, '')
})

// ── 场景 5：memory_query 工具 ───────────────────────────────────────────
When('agent 调用 memory_query 查询全局记忆', async function () {
  await this.callTool({})
})

Then('返回两条记忆', function () {
  assert.equal(this.lastToolValue.items.length, 2)
})

Then('返回一条记忆', function () {
  assert.equal(this.lastToolValue.items.length, 1)
})

When('agent 以关键词 {string} 过滤查询', async function (keyword) {
  await this.callTool({ keyword })
})

Then('只返回 {string}', function (desc) {
  assert.equal(this.lastToolValue.items.length, 1)
  assert.equal(this.lastToolValue.items[0].desc, desc)
})

Then('查询不改变记忆内容', async function () {
  const r = await this.callRoute('GET', '/my-memory/api/memory?scope=global')
  assert.equal(r.json.value.items.length, 2, 'memory unchanged after read-only queries')
})

// ── 场景 6-8：memory_save 工具（issue #107）────────────────────────────
When('agent 调用 memory_save 保存全局记忆 {string}', async function (desc) {
  this.lastDesc = desc
  await this.runGate('memory_save', { desc })
})

Then('触发用户确认流程（ask 门）', function () {
  assert.ok(this.lastAsk, 'gate answered')
  assert.equal(this.lastAsk.kind, 'ask', 'memory_save raises a DSH native approval (ask)')
  assert.ok(this.lastAsk.reason.includes('确认'), 'reason asks for user consent')
})

When('用户批准该保存', async function () {
  await this.callSave({ desc: '用户偏好用 pnpm' })
})

Then('memory_save 写入成功并返回条目 id', function () {
  assert.ok(this.lastSaveValue, 'save returned a value')
  assert.ok(this.lastSaveValue.item.id.startsWith('mem-'), 'returned item id')
  assert.equal(this.lastSaveValue.item.desc, '用户偏好用 pnpm')
})

Then('该记忆内容为 {string}', function (desc) {
  assert.equal(this.lastToolValue.items[0].desc, desc)
})

Then('查询不触发用户确认流程', async function () {
  await this.runGate('memory_query', {})
  assert.equal(this.lastAsk.kind, 'allow', 'read-only tools do not raise an approval gate')
})

// ── 场景 10：保存长记忆保留完整内容，注入按语义截断（issue #105）─────────
Then('section 文本不包含 {string}', function (desc) {
  assert.ok(!this.lastSectionText.includes(desc), `section text excludes ${desc}`)
})

// ── 场景 15-17：权限模式感知的保存策略（issue #208）+ 来源标记（#209）────
When(
  '会话 {string} 的审批策略为 {string} 且 saveApproval 为 {string}',
  async function (sessionId, policy, saveApproval) {
    await this.setPolicy(sessionId, policy, saveApproval)
  },
)

Then('未写入任何记忆', async function () {
  const value = await this.callTool({})
  assert.equal(value.items.length, 0, 'nothing was written')
})

Then('保存未经用户确认直接放行', function () {
  assert.ok(this.lastAsk, 'gate answered')
  assert.equal(this.lastAsk.kind, 'allow', 'policy=never + saveApproval=auto allows the write without an ask gate')
})

Then('保存被明确拒绝且提示包含 {string} 与 {string}', function (first, second) {
  assert.ok(this.lastAsk, 'gate answered')
  assert.equal(this.lastAsk.kind, 'deny', 'policy=never + saveApproval=always fails explicitly')
  assert.ok(this.lastAsk.reason.includes(first), `reason mentions ${first}: ${this.lastAsk.reason}`)
  assert.ok(this.lastAsk.reason.includes(second), `reason mentions ${second}: ${this.lastAsk.reason}`)
})

When('会话 {string} 执行该保存', async function (sessionId) {
  this.saveSessionId = sessionId
  await this.callSave({ desc: this.lastDesc }, this.defaultExec())
})

Then('全局记忆包含 {string} 且来源会话为 {string}', async function (desc, sessionId) {
  const value = await this.callTool({})
  const item = value.items.find((entry) => entry.desc === desc)
  assert.ok(item, `global memory contains ${desc}`)
  assert.equal(item.source.sessionId, sessionId, 'the entry records the writing session (#209)')
  assert.ok(item.source.at > 0, 'the entry records the write timestamp (#209)')
  const queryText = this.tool().output.render({}, value)[0].text
  assert.ok(queryText.includes(sessionId.slice(0, 8)), `the query render carries the source session: ${queryText}`)
})

// ── 场景 11：面板拉取条目长度精简引导配置（issue #105）───────────────────
When('查询记忆 API 配置', async function () {
  await this.callRoute('GET', '/my-memory/api/config')
})

Then('返回精简单条长度上限 {int}', function (limit) {
  assert.equal(this.lastResponse.json.value.maxEntryLength, limit)
})

Then('返回单条注入长度上限 {int}', function (limit) {
  assert.equal(this.lastResponse.json.value.maxDescLength, limit)
})

// ── 场景 18-22：按类型保存 + memory_delete 工具（issue #192）─────────────
When('agent 调用 memory_save 保存全局记忆 {string} 类型为 {string}', async function (desc, category) {
  this.lastSaveArgs = { desc, category }
  await this.runGate('memory_save', this.lastSaveArgs)
})

When('用户批准该带类型的保存', async function () {
  await this.callSave(this.lastSaveArgs)
})

Then('全局记忆条目 {string} 的分类为 {string}', async function (desc, category) {
  const value = await this.callTool({})
  const item = value.items.find((entry) => entry.desc === desc)
  assert.ok(item, `global memory contains ${desc}`)
  assert.equal(item.category, category, 'the entry carries the requested category')
})

Then('查询渲染文本包含分类 {string}', async function (label) {
  const value = await this.callTool({})
  const text = this.tool().output.render({}, value)[0].text
  assert.ok(text.includes(label), `query render shows the category label: ${text}`)
})

When('agent 调用 memory_delete 删除该记忆', async function () {
  assert.ok(this.lastSaveValue?.item?.id, 'a saved entry exists to delete')
  this.lastDeleteArgs = { id: this.lastSaveValue.item.id }
  await this.runGate('memory_delete', this.lastDeleteArgs)
})

Then('确认文案包含待删内容 {string}', function (desc) {
  assert.ok(this.lastAsk, 'gate answered')
  assert.ok(this.lastAsk.reason.includes(desc), `the ask reason names the entry: ${this.lastAsk.reason}`)
  assert.ok(this.lastAsk.reason.includes('删除'), 'the ask reason is about deletion')
})

When('用户拒绝该删除', function () {
  // 宿主语义：ask 未被批准 → 工具不执行（记忆不变）
  this.deleteRejected = true
})

When('用户批准该删除', async function () {
  this.lastDeleteValue = await this.deleteTool().execute(this.lastDeleteArgs, this.defaultExec())
})

Then('删除回执包含分类 {string}', function (label) {
  assert.ok(this.lastDeleteValue, 'delete returned a value')
  const text = this.deleteTool().output.render({}, this.lastDeleteValue)[0].text
  assert.ok(text.includes(label), `the delete receipt shows the category: ${text}`)
})

When('agent 调用 memory_delete 删除 id {string}', async function (id) {
  this.lastDeleteError = null
  try {
    await this.deleteTool().execute({ id }, this.defaultExec())
  } catch (error) {
    this.lastDeleteError = error
  }
})

Then('删除失败且错误包含 {string}', function (needle) {
  assert.ok(this.lastDeleteError, 'the deletion failed loudly')
  assert.ok(this.lastDeleteError.message.includes(needle), `error mentions ${needle}: ${this.lastDeleteError.message}`)
})

When('agent 调用 memory_delete 删除全局记忆 {string}', async function (desc) {
  const value = await this.callTool({})
  const item = value.items.find((entry) => entry.desc === desc)
  assert.ok(item, `global memory contains ${desc}`)
  this.lastDeleteArgs = { id: item.id }
  await this.runGate('memory_delete', this.lastDeleteArgs)
})

When('会话 {string} 执行该删除', async function (sessionId) {
  assert.ok(this.lastDeleteArgs, `session ${sessionId} has a pending deletion to run`)
  this.lastDeleteValue = await this.deleteTool().execute(this.lastDeleteArgs, this.defaultExec())
})

Then('删除未经用户确认直接放行', function () {
  assert.ok(this.lastAsk, 'gate answered')
  assert.equal(this.lastAsk.kind, 'allow', 'policy=never + saveApproval=auto deletes without an ask gate')
})

Then('全局记忆仍包含 {string}', async function (desc) {
  const value = await this.callTool({})
  assert.ok(
    value.items.some((entry) => entry.desc === desc),
    `a rejected deletion keeps ${desc}`,
  )
})

Then('全局记忆不包含 {string}', async function (desc) {
  const value = await this.callTool({})
  assert.ok(!value.items.some((entry) => entry.desc === desc), `global memory no longer contains ${desc}`)
})

// ── 全局提示词（issue #465）：与全局记忆完全隔离 ──────────────────────────

function promptSection(world) {
  const section = world.sections.find((s) => s.name === 'dsh-my-memory:prompts')
  assert.ok(section, 'dsh-my-memory:prompts section registered')
  return section
}

When('查询全局提示词', async function () {
  await this.callRoute('GET', '/my-memory/api/prompts')
})

When('用户确认新增提示词 {string}', async function (text) {
  const r = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'add',
    title: text,
    text,
    confirmed: true,
  })
  assert.equal(r.status, 200, `prompt add succeeded: ${JSON.stringify(r.json)}`)
})

When('用户尝试新增超出上限的提示词 {string}', async function (text) {
  // 上限是安全阀：超出即 400 拒绝（绝不静默扩容），且不改变已有条目
  this.lastPromptReject = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'add',
    title: text,
    text,
    confirmed: true,
  })
  assert.equal(this.lastPromptReject.status, 400, 'add beyond maxPromptItems is refused')
})

When('用户停用提示词 {string}', async function (needle) {
  const list = await this.callRoute('GET', '/my-memory/api/prompts')
  const item = list.json.value.items.find((i) => i.text.includes(needle) || i.builtin === needle)
  assert.ok(item, `prompt ${needle} exists`)
  const r = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'toggle',
    id: item.id,
    enabled: false,
    confirmed: true,
  })
  assert.equal(r.status, 200, 'toggle succeeded')
})

When('提交未携带同意标记的提示词写操作', async function () {
  await this.callRoute('POST', '/my-memory/api/prompts', { action: 'add', title: '静默', text: '静默写入' })
})

When('组装提示词 section', function () {
  this.lastPromptSectionText = promptSection(this).text({})
})

When('组装系统提示词与提示词 section', function () {
  const memory = this.section()
  assert.ok(memory, 'dsh-my-memory section registered')
  this.lastSectionText = memory.text({})
  this.lastPromptSectionText = promptSection(this).text({})
})

Then('提示词列表包含内置种子 {string}', function (builtin) {
  const items = this.lastResponse.json.value.items
  assert.ok(
    items.some((i) => i.builtin === builtin),
    `prompts contain ${builtin}`,
  )
  assert.ok(
    items.some((i) => i.builtin === builtin && i.text.includes('简体中文')),
    'the seed carries the Chinese-thinking instruction',
  )
})

Then('内置种子默认启用', function () {
  const seed = this.lastResponse.json.value.items.find((i) => i.builtin === 'builtin:think-zh')
  assert.equal(seed.enabled, true, 'the seed ships enabled (behaviour-equivalent migration)')
  assert.equal(seed.title.length > 0, true, 'the seed has a display title')
})

Then('提示词的 section 顺序排在系统提示词最前', function () {
  const order = promptSection(this).order
  assert.ok(order < -1000, `prompts section leads the system prompt (before the host identity section): ${order}`)
})

Then('提示词 section 文本包含 {string}', function (text) {
  assert.ok(this.lastPromptSectionText.includes(text), `prompt section contains ${text}`)
})

Then('提示词 section 文本不包含 {string}', function (text) {
  assert.ok(!this.lastPromptSectionText.includes(text), `prompt section excludes ${text}`)
})

Then('提示词 section 文本为空', function () {
  assert.equal(this.lastPromptSectionText, '', 'all prompts disabled → empty section')
})

Then('提示词数量仍为 {int}', async function (count) {
  const r = await this.callRoute('GET', '/my-memory/api/prompts')
  assert.equal(r.json.value.items.length, count, 'no silent prompt write')
})

Then('提示词列表包含提示词 {string} 且不包含 {string}', async function (present, absent) {
  const r = await this.callRoute('GET', '/my-memory/api/prompts')
  const items = r.json.value.items
  assert.ok(
    items.some((i) => i.text === present),
    `prompts contain ${present}`,
  )
  assert.ok(!items.some((i) => i.text === absent), `prompts exclude ${absent}`)
})

// ── 提示词编辑 / 排序 / 删除 / 上限（issue #465）──────────────────────────

When('用户把提示词 {string} 上移', async function (title) {
  const list = await this.callRoute('GET', '/my-memory/api/prompts')
  const item = list.json.value.items.find((i) => i.title === title)
  assert.ok(item, `prompt ${title} exists`)
  const r = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'reorder',
    id: item.id,
    direction: 'up',
    confirmed: true,
  })
  assert.equal(r.status, 200, 'reorder succeeded')
})

Then('启用提示词的注入顺序为 {string}', async function (expected) {
  const r = await this.callRoute('GET', '/my-memory/api/prompts')
  // 顺序断言只看**启用**的条目（注入的就是这些，且顺序即注入顺序）
  const titles = r.json.value.items.filter((i) => i.enabled === true).map((i) => i.title)
  assert.deepEqual(titles, expected.split(','), 'enabled prompt order matches the injection order')
})

When('用户把提示词 {string} 编辑为正文 {string}', async function (title, text) {
  const list = await this.callRoute('GET', '/my-memory/api/prompts')
  const item = list.json.value.items.find((i) => i.title === title)
  assert.ok(item, `prompt ${title} exists`)
  const r = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'update',
    id: item.id,
    title: text,
    text,
    confirmed: true,
  })
  assert.equal(r.status, 200, 'update succeeded')
})

When('用户删除提示词 {string}', async function (title) {
  const list = await this.callRoute('GET', '/my-memory/api/prompts')
  const item = list.json.value.items.find((i) => i.title === title)
  assert.ok(item, `prompt ${title} exists`)
  const r = await this.callRoute('POST', '/my-memory/api/prompts', {
    action: 'delete',
    id: item.id,
    confirmed: true,
  })
  assert.equal(r.status, 200, 'delete succeeded')
})

When('以 maxPromptItems 为 {int} 重载提示词能力', async function (maxPromptItems) {
  // 换全新 DSH_HOME 重挂载（提示词文件不存在 → 只迁入种子），并把条目上限压到
  // maxPromptItems（安全阀断言：超出即拒绝，绝不静默扩容）。
  const home = dirSync({ unsafeCleanup: true, prefix: 'dmm-feature-prompts-' }).name
  process.env.DSH_HOME = home
  // 新 home 尚无 prompts.json → 只迁入内置种子（不补种），上限从干净状态起算
  this.sections.length = 0
  this.tools.length = 0
  this.events.length = 0
  await this.boot({ maxPromptItems })
})
