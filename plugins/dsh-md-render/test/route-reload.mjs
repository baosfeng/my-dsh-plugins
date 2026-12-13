/**
 * 路由「先撤旧再注册」防回归（HMR 重载 / 重复 apply）。
 *
 * 背景：注册挂在常驻 root 上的路由不会随插件 fiber 回收而消失，而 HMR 会**丢弃
 * ES 模块缓存并重新求值**插件模块 —— 模块级去重表（WeakMap）随之重置，旧路由仍在，
 * 第二次注册就撞上宿主的 `webserver: duplicate prefix route "/md-render/api"`
 * （插件详情页显示「1 异常」）。
 *
 * 钉死两条契约：
 *  1. 同一进程内模块重新求值后再次 apply **不抛错**，路由始终只有一条；
 *  2. 新 apply 的 handler 指向**新实例**（读新配置），且旧 root effect 被撤销（不累积）。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** 模拟宿主 webServer：重复 (kind, path) 抛错（与 `packages/host/webserver` 一致）。 */
function fakeHost() {
  const routes = new Map()
  const effects = []
  const ctx = {
    logger: { info() {}, warn() {} },
    get() {
      return undefined
    },
    effect(execute) {
      const entry = { dispose: execute(), disposed: false }
      effects.push(entry)
      // cordis 的 effect 返回撤销函数：撤路由 + 标记 effect 已回收。
      return () => {
        if (entry.disposed) return
        entry.disposed = true
        if (typeof entry.dispose === 'function') entry.dispose()
      }
    },
    webServer: {
      host: '127.0.0.1',
      register(route) {
        if (routes.has(route.path)) {
          throw new Error(`webserver: duplicate ${route.kind} route "${route.path}"`)
        }
        routes.set(route.path, route)
        return () => routes.delete(route.path)
      },
    },
  }
  return { ctx, routes, effects }
}

/** 按新 URL（查询串区分）加载同一模块，模拟 HMR 重新求值出的新模块实例。 */
function reload(specifier) {
  const url = pathToFileURL(fileURLToPath(new URL(specifier, import.meta.url))).href
  return import(`${url}?reload=${String(Math.random()).slice(2)}`)
}

/** 构造 GET 请求，经路由 handler 取回 JSON 响应。 */
async function getJson(route, path) {
  const response = {
    status: 0,
    body: '',
    writeHead(status) {
      response.status = status
    },
    write() {
      return true
    },
    end(chunk) {
      if (chunk !== undefined) response.body += String(chunk)
    },
  }
  const request = { url: path, method: 'GET', headers: { host: '127.0.0.1:3080' } }
  await route.handler(request, response)
  return { status: response.status, body: JSON.parse(response.body) }
}

test('模块重新求值后再次 apply 不撞 duplicate，且 handler 指向新实例', async () => {
  const { ctx, routes, effects } = fakeHost()

  const first = await reload('../lib/routes/config.js')
  first.registerConfigRoutes(ctx, { mark: 'first' }, async () => {}, {})
  assert.deepEqual([...routes.keys()], ['/md-render/api'], 'first apply registers once')
  assert.equal((await getJson(routes.get('/md-render/api'), '/md-render/api/config')).body.value.mark, 'first')

  const second = await reload('../lib/routes/config.js')
  assert.doesNotThrow(
    () => second.registerConfigRoutes(ctx, { mark: 'second' }, async () => {}, {}),
    'a fresh module instance (HMR re-evaluation) must not duplicate the route',
  )
  assert.deepEqual([...routes.keys()], ['/md-render/api'], 'still exactly one route')
  assert.equal(
    (await getJson(routes.get('/md-render/api'), '/md-render/api/config')).body.value.mark,
    'second',
    'handler points at the new plugin instance',
  )
  assert.equal(effects.filter((e) => e.disposed).length, 1, 'old root effect was disposed (no accumulation)')
})

test('assets 路由同样跨模块实例去重', async () => {
  const { ctx, routes } = fakeHost()
  const first = await reload('../lib/routes/assets.js')
  first.registerAssetRoutes(ctx)
  const second = await reload('../lib/routes/assets.js')
  assert.doesNotThrow(() => second.registerAssetRoutes(ctx), 'no duplicate /md-render/assets')
  assert.deepEqual([...routes.keys()], ['/md-render/assets'], 'still exactly one route')
})

test('同一实例重复 apply 只保留一条路由', async () => {
  const { ctx, routes, effects } = fakeHost()
  const mod = await reload('../lib/routes/config.js')
  mod.registerConfigRoutes(ctx, {}, async () => {}, {})
  mod.registerConfigRoutes(ctx, {}, async () => {}, {})
  assert.deepEqual([...routes.keys()], ['/md-render/api'], 'idempotent apply')
  assert.equal(effects.length, 2, 'a fresh effect per apply, previous one disposed')
  assert.equal(effects.filter((e) => e.disposed).length, 1, 'exactly one live effect')
})
