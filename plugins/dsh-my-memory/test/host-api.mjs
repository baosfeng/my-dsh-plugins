/**
 * dsh-my-memory — API route + apply() integration tests.
 *
 * 覆盖：fence 403、GET memory（全局）、POST memory（add/update/delete
 * + confirmed 标记强制）、非法 action 400、未知方法 404、错误响应。
 * 项目记忆与 /session 端点已整体移除，本文件只覆盖全局一套。
 */
import { test, afterAll } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { dirSync } from 'tmp'
import { apply, inject } from '../lib/index.js'
import { DEFAULT_MAX_DESC_LENGTH } from '../lib/memory-text.js'
import { waitForFile } from '../../dsh-shared/test-kit/wait.mjs'

const dir = dirSync({ unsafeCleanup: true, prefix: 'dmm-api-test-' }).name
process.env.DSH_HOME = dir
const homes = []

afterAll(() => {
  for (const home of homes) rmSync(home, { recursive: true, force: true })
  rmSync(dir, { recursive: true, force: true })
})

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

function makeRequest(method, url, body, overrides) {
  const req = {
    method,
    url,
    headers: {
      host: '127.0.0.1:3080',
      'sec-fetch-site': 'same-origin',
      origin: 'http://127.0.0.1:3080',
    },
    ...(overrides ?? {}),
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

function captureRoute(prefix) {
  let captured
  const holder = {
    set: (route) => {
      if (route.kind === 'prefix' && route.path === prefix) captured = route
    },
    get: () => captured,
  }
  return holder
}

async function boot(overrides) {
  // 每个 boot 使用独立的 DSH_HOME，避免测试间持久化状态泄漏
  const home = dirSync({ unsafeCleanup: true, prefix: 'dmm-api-home-' }).name
  homes.push(home)
  process.env.DSH_HOME = home
  const apiHolder = captureRoute('/my-memory/api')
  const logs = []
  const ctx = {
    logger: { info: (m) => logs.push(m), warn: () => {} },
    webRuntime: { trustedHosts: [] },
    systemPrompt: { section: () => () => {} },
    tools: { register: () => () => {} },
    webServer: {
      register: (route) => {
        apiHolder.set(route)
        return () => {}
      },
    },
    sessions: {
      get: (id) => (id === 'work-session' ? { header: { cwd: '/work/proj' } } : undefined),
    },
    events: [],
    effectCallbacks: [],
    on(name, listener) {
      this.events.push({ name, listener })
    },
    effect(callback, label) {
      this.effectCallbacks.push({ callback, label })
      const disposer = callback()
      if (typeof disposer === 'function') this.effectCallbacks.push({ disposer, label: `${label}:disposer` })
      return disposer
    },
    ...(overrides ?? {}),
  }
  await apply(ctx)
  return { ctx, logs, getRoute: () => apiHolder.get() }
}

async function callRoute(getRoute, method, url, body, overrides) {
  const route = getRoute()
  assert.ok(route, 'route registered')
  const res = makeResponse()
  await route.handler(makeRequest(method, url, body, overrides), res)
  return { status: res._status, json: res._body === '' ? null : JSON.parse(res._body) }
}

test('apply registers the API route and declares the required injects', async () => {
  const { getRoute, ctx } = await boot()
  assert.ok(getRoute(), '/my-memory/api route registered')
  assert.deepEqual(
    inject,
    ['systemPrompt', 'tools', 'webServer', 'sessions'],
    'inject list intact（0.2.1 起不再硬注入 webRuntime）',
  )
  const disposers = ctx.effectCallbacks.filter((e) => typeof e.disposer === 'function')
  assert.ok(disposers.length >= 5, 'store/section/query-tool/save-tool/route effects return disposers')
})

test('apply registers memory_save and its pre-execute user-consent gate (issue #107)', async () => {
  const registered = []
  const events = []
  const home = dirSync({ unsafeCleanup: true, prefix: 'dmm-api-save-' }).name
  homes.push(home)
  process.env.DSH_HOME = home
  const ctx = {
    logger: { info: () => {}, warn: () => {} },
    webRuntime: { trustedHosts: [] },
    systemPrompt: { section: () => () => {} },
    tools: {
      register: (tool) => {
        registered.push(tool)
        return () => {}
      },
    },
    webServer: { register: () => () => {} },
    events,
    effectCallbacks: [],
    on(name, listener) {
      events.push({ name, listener })
    },
    effect(callback) {
      callback()
      return () => {}
    },
  }
  await apply(ctx)
  const saveTool = registered.find((t) => t.name === 'memory_save')
  assert.ok(saveTool, 'memory_save tool registered')
  assert.deepEqual(saveTool.parameters.required, ['desc'], 'desc is the only required parameter')
  const gateEvent = events.find((e) => e.name === 'tools/pre-execute')
  assert.ok(gateEvent, 'tools/pre-execute listener registered')
  // gate: memory_save → ask（触发原生审批）；其它工具 → 透传下游决策
  const decision = { kind: 'allow' }
  const ask = await gateEvent.listener({ name: 'memory_save', arguments: { desc: '偏好' } }, async () => decision)
  assert.equal(ask.kind, 'ask', 'memory_save raises the approval gate')
  const pass = await gateEvent.listener({ name: 'memory_query', arguments: {} }, async () => decision)
  assert.equal(pass, decision, 'other tools pass through')
})

test('API refuses requests outside the fence (403)', async () => {
  const { getRoute } = await boot()
  const res = makeResponse()
  await getRoute().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: { host: 'evil.example', 'sec-fetch-site': 'cross-site' },
    }),
    res,
  )
  assert.equal(res._status, 403, 'fenced')
  assert.equal(JSON.parse(res._body).ok, false, '403 body marks ok:false')
})

test('GET /memory lists the global memory', async () => {
  const { getRoute } = await boot()
  const r = await callRoute(getRoute, 'GET', '/my-memory/api/memory?scope=global')
  assert.equal(r.status, 200)
  assert.equal(r.json.ok, true)
  assert.deepEqual(Object.keys(r.json.value), ['items'], 'the payload carries items only (no scope/projectRoot)')
  assert.deepEqual(r.json.value.items, [])
})

test('GET /memory ignores the removed scope parameter and always answers the global memory', async () => {
  const { getRoute } = await boot()
  await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '回复使用中文',
    confirmed: true,
  })
  const projectQuery = await callRoute(getRoute, 'GET', '/my-memory/api/memory?scope=project&cwd=%2Fwork%2Fproj')
  assert.equal(projectQuery.status, 200, 'a stale scope=project query no longer fails')
  assert.equal(projectQuery.json.value.items.length, 1, 'it answers the global memory instead')
  assert.equal(projectQuery.json.value.items[0].desc, '回复使用中文')
})

test('GET /session is gone (项目记忆已整体移除)', async () => {
  const { getRoute } = await boot()
  const r = await callRoute(getRoute, 'GET', '/my-memory/api/session?sessionId=work-session')
  assert.equal(r.status, 404, 'the session endpoint no longer exists')
  assert.equal(r.json.error.message, 'unknown my-memory API method')
})

test('GET /config exposes the entry-length guidance (issue #105)', async () => {
  const { getRoute } = await boot()
  const r = await callRoute(getRoute, 'GET', '/my-memory/api/config')
  assert.equal(r.status, 200)
  assert.equal(r.json.ok, true)
  assert.equal(r.json.value.maxEntryLength, 50, 'default entry-length guidance (issue #105 suggestion)')
  assert.equal(r.json.value.maxDescLength, DEFAULT_MAX_DESC_LENGTH, 'default injection cap follows the shared constant')
})

test('POST /memory keeps the FULL desc in storage even when it exceeds maxEntryLength (issue #105)', async () => {
  const { getRoute } = await boot()
  const longDesc = '第一句完整的话。第二句解释性话语，超过建议的精简长度但是应该完整保留在存储中。'
  const add = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: longDesc,
    confirmed: true,
  })
  assert.equal(add.status, 200, 'long entries are NOT rejected (guidance, not a hard limit)')
  assert.equal(add.json.value.items.length, 1)
  assert.equal(add.json.value.items[0].desc, longDesc, 'full desc preserved verbatim in storage')
})

test('POST /memory refuses writes without the user-consent marker (400)', async () => {
  const { getRoute } = await boot()
  const r = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '静默写入',
  })
  assert.equal(r.status, 400)
  assert.ok(r.json.error.message.includes('confirmed'), 'consent marker required')
})

test('POST /memory add → update → delete round trip with consent', async () => {
  const { getRoute } = await boot()
  const add = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '回复使用中文',
    confirmed: true,
  })
  assert.equal(add.status, 200)
  assert.equal(add.json.value.items.length, 1)
  const id = add.json.value.items[0].id
  assert.ok(id.startsWith('mem-'), 'generated id')

  const update = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'update',
    id,
    desc: '回复必须使用中文',
    confirmed: true,
  })
  assert.equal(update.status, 200)
  assert.equal(update.json.value.items[0].desc, '回复必须使用中文')

  const del = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'delete',
    id,
    confirmed: true,
  })
  assert.equal(del.status, 200)
  assert.deepEqual(del.json.value.items, [])
})

test('POST /memory persists to disk after the debounce flush', async () => {
  const { getRoute } = await boot()
  await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '持久化条目',
    confirmed: true,
  })
  // 等落盘：轮询文件内容（不再固定等 400ms 赌防抖窗口 —— issue #343）
  await waitForFile(join(process.env.DSH_HOME, 'memory.json'), (text) => JSON.parse(text).items?.length === 1)
  const onDisk = JSON.parse(readFileSync(join(process.env.DSH_HOME, 'memory.json'), 'utf8'))
  assert.equal(onDisk.items.length, 1, 'persisted after the debounce window')
  assert.equal(onDisk.items[0].desc, '持久化条目')
})

test('validation errors: bad action, missing fields, unknown id', async () => {
  const { getRoute } = await boot()
  const badAction = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'bogus',
    confirmed: true,
  })
  assert.equal(badAction.status, 400)
  const emptyDesc = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'add',
    desc: '   ',
    confirmed: true,
  })
  assert.equal(emptyDesc.status, 400)
  const updateMissing = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'update',
    id: 'nope',
    desc: 'x',
    confirmed: true,
  })
  assert.equal(updateMissing.status, 404)
  const deleteMissing = await callRoute(getRoute, 'POST', '/my-memory/api/memory', {
    action: 'delete',
    id: 'nope',
    confirmed: true,
  })
  assert.equal(deleteMissing.status, 404)
})

test('unknown methods answer 404', async () => {
  const { getRoute } = await boot()
  const getConfig = await callRoute(getRoute, 'GET', '/my-memory/api/nope')
  assert.equal(getConfig.status, 404)
  const putMemory = await callRoute(getRoute, 'PUT', '/my-memory/api/memory', {})
  assert.equal(putMemory.status, 404)
})

test('handler errors are answered with a 400 JSON body', async () => {
  const { getRoute } = await boot()
  const huge = 'x'.repeat(1_100_000)
  const res = makeResponse()
  const route = getRoute()
  const req = makeRequest('POST', '/my-memory/api/memory', {
    action: 'add',
    desc: huge,
    confirmed: true,
  })
  await route.handler(req, res)
  assert.equal(res._status, 400)
  const body = JSON.parse(res._body)
  assert.equal(body.ok, false)
  assert.ok(typeof body.error.message === 'string')
})

test('fence: non-loopback hosts and origin mismatch are refused', async () => {
  const { getRoute } = await boot()
  const res1 = makeResponse()
  await getRoute().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: { host: '192.168.1.10:3080', 'sec-fetch-site': 'same-origin' },
    }),
    res1,
  )
  assert.equal(res1._status, 403, 'non-loopback host refused')
  const res2 = makeResponse()
  await getRoute().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: {
        host: '127.0.0.1:3080',
        'sec-fetch-site': 'same-origin',
        origin: 'http://evil.example',
      },
    }),
    res2,
  )
  assert.equal(res2._status, 403, 'origin mismatch refused')
})

test('fence: missing origin is allowed, unparseable origin is refused', async () => {
  const { getRoute } = await boot()
  const res1 = makeResponse()
  await getRoute().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: { host: '127.0.0.1:3080', 'sec-fetch-site': 'same-origin' },
    }),
    res1,
  )
  assert.equal(res1._status, 200, 'no origin header → allowed')
  const res2 = makeResponse()
  await getRoute().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: { host: '127.0.0.1:3080', 'sec-fetch-site': 'same-origin', origin: 'not a url' },
    }),
    res2,
  )
  assert.equal(res2._status, 403, 'unparseable origin → refused')
})

test('fence: explicitly trusted hosts are allowed', async () => {
  const holder = captureRoute('/my-memory/api')
  const ctx = {
    logger: { info: () => {}, warn: () => {} },
    webRuntime: { trustedHosts: ['dsh.internal:3080'] },
    systemPrompt: { section: () => () => {} },
    tools: { register: () => () => {} },
    webServer: {
      register: (route) => {
        holder.set(route)
        return () => {}
      },
    },
    events: [],
    effectCallbacks: [],
    on() {},
    effect(callback) {
      callback()
      return () => {}
    },
  }
  await apply(ctx)
  const res = makeResponse()
  await holder.get().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: {
        host: 'dsh.internal:3080',
        'sec-fetch-site': 'same-origin',
        origin: 'http://dsh.internal:3080',
      },
    }),
    res,
  )
  assert.equal(res._status, 200, 'trusted host allowed')
})

test('fence: DSH 0.2.1 从 webStartup.trustedHosts 取信任源（webRuntime 已移除）', async () => {
  const holder = captureRoute('/my-memory/api')
  const ctx = {
    logger: { info: () => {}, warn: () => {} },
    get: (name) => (name === 'webStartup' ? { trustedHosts: ['dsh.internal:3080'] } : undefined),
    systemPrompt: { section: () => () => {} },
    tools: { register: () => () => {} },
    webServer: {
      register: (route) => {
        holder.set(route)
        return () => {}
      },
    },
    events: [],
    effectCallbacks: [],
    on() {},
    effect(callback) {
      callback()
      return () => {}
    },
  }
  await apply(ctx)
  const res = makeResponse()
  await holder.get().handler(
    makeRequest('GET', '/my-memory/api/memory?scope=global', undefined, {
      headers: {
        host: 'dsh.internal:3080',
        'sec-fetch-site': 'same-origin',
        origin: 'http://dsh.internal:3080',
      },
    }),
    res,
  )
  assert.equal(res._status, 200, 'webStartup trusted host allowed')
})

test('apply logs an info line with the [dsh-my-memory] prefix (issue #155)', async () => {
  const { logs } = await boot()
  assert.ok(logs.length >= 1, 'at least one log line emitted')
  assert.ok(logs[0].startsWith('[dsh-my-memory]'), 'log line carries the unified plugin prefix')
  assert.ok(logs[0].includes('已启用'), 'log line describes the enabled behavior')
})

test('API write logs an info line with action/itemId (issue #155)', async () => {
  const { getRoute, logs } = await boot()
  const add = await callRoute(getRoute, 'POST', '/my-memory/api/memory', { action: 'add', desc: 'x', confirmed: true })
  assert.equal(add.status, 200, 'write accepted')
  const addLog = logs.find((line) => line.includes('API 写操作完成'))
  assert.ok(addLog !== undefined, 'write info log emitted')
  assert.ok(addLog.startsWith('[dsh-my-memory]'), 'write log carries the unified plugin prefix')
  assert.ok(addLog.includes('action=add'), 'write log carries the action')
  assert.ok(!addLog.includes('scope='), 'the removed scope no longer appears in the log')
  // 带 id 的写操作把 itemId 记进日志：add 的 id 由 store 生成后回填，delete 用它
  const id = add.json.value.items[0].id
  assert.ok(addLog.includes(`itemId=${id}`), 'add log carries the store-minted item id')
  await callRoute(getRoute, 'POST', '/my-memory/api/memory', { action: 'delete', id, confirmed: true })
  const deleteLog = logs.filter((line) => line.includes('API 写操作完成')).at(-1)
  assert.ok(deleteLog.includes(`itemId=${id}`), 'write log carries the item id')
})

// ── 恒定通道已删除：update 必须带 desc，pinned 不再是字段 ─────────────

test('API update requires desc and never stores a pinned field', async () => {
  const { getRoute } = await boot()
  const add = makeResponse()
  await getRoute().handler(
    makeRequest('POST', '/my-memory/api/memory', {
      action: 'add',
      desc: '禁止创建 goal 任务',
      confirmed: true,
    }),
    add,
  )
  assert.equal(add._status, 200, 'add accepted')
  const list = makeResponse()
  await getRoute().handler(makeRequest('GET', '/my-memory/api/memory?scope=global'), list)
  const added = JSON.parse(list._body).value.items
  assert.equal(added.length, 1)
  assert.equal('pinned' in added[0], false, 'no pinned metadata stored')
  const noDesc = makeResponse()
  await getRoute().handler(
    makeRequest('POST', '/my-memory/api/memory', {
      action: 'update',
      id: added[0].id,
      pinned: true,
      confirmed: true,
    }),
    noDesc,
  )
  assert.equal(noDesc._status, 400, 'update without desc is rejected')
  const edit = makeResponse()
  await getRoute().handler(
    makeRequest('POST', '/my-memory/api/memory', {
      action: 'update',
      id: added[0].id,
      desc: '禁止创建 goal 子任务',
      confirmed: true,
    }),
    edit,
  )
  assert.equal(edit._status, 200, 'desc update accepted')
  assert.equal(JSON.parse(edit._body).value.items[0].desc, '禁止创建 goal 子任务', 'desc updated')
})
