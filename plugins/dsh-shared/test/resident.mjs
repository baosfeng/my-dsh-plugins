/**
 * dsh-shared — 常驻路由注册（registerResidentRoute）。
 *
 * 核心契约：同 path 的旧注册（上一个插件实例 / 上一次 apply）先撤销再注册，
 * 因此 HMR 重新求值出的新模块实例不会撞宿主的 duplicate prefix route，
 * 且路由 handler 永远指向最新实例；注册表的进程级存储跨模块实例共享。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerResidentRoute } from '../lib/resident.js'

/** 模拟宿主 webServer：重复 (kind, path) 抛错，与真实 host 语义一致。 */
function fakeServer() {
  const prefixes = new Map()
  const exact = new Map()
  return {
    prefixes,
    exact,
    routes: prefixes,
    register(route) {
      const table = route.kind === 'prefix' ? prefixes : exact
      if (table.has(route.path)) {
        throw new Error(`webserver: duplicate ${route.kind} route "${route.path}"`)
      }
      table.set(route.path, route)
      return () => table.delete(route.path)
    },
  }
}

/** 模拟 cordis：effect 立即执行 execute，返回撤销函数。 */
function fakeCtx(webServer) {
  const effects = []
  return {
    effects,
    webServer,
    effect(execute) {
      const entry = { dispose: execute(), disposed: false }
      effects.push(entry)
      return () => {
        if (entry.disposed) return
        entry.disposed = true
        if (typeof entry.dispose === 'function') entry.dispose()
      }
    },
  }
}

function handlerOf(tag) {
  return () => tag
}

test('注册后路由存在，撤销后路由与 effect 都回收', () => {
  const server = fakeServer()
  const ctx = fakeCtx(server)
  const dispose = registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('a') }, 'x: /x/api')
  assert.deepEqual([...server.routes.keys()], ['/x/api'])
  dispose()
  assert.equal(server.routes.size, 0, 'route removed')
  assert.equal(ctx.effects.filter((e) => e.disposed).length, 1, 'root effect disposed')
})

test('同 path 重复注册先撤旧再注册：不抛错、只有一条、handler 指向新实例', () => {
  const server = fakeServer()
  const ctx = fakeCtx(server)
  registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('old') }, 'x: /x/api')
  assert.doesNotThrow(
    () => registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('new') }, 'x: /x/api'),
    'replace must not trip the host duplicate guard',
  )
  assert.deepEqual([...server.routes.keys()], ['/x/api'])
  assert.equal(server.routes.get('/x/api').handler(), 'new', 'handler from the newest instance')
  assert.equal(ctx.effects.filter((e) => e.disposed).length, 1, 'only the newest effect stays alive')
})

test('模块重新求值（HMR）后仍共享注册表：跨模块实例也不 duplicate', async () => {
  const server = fakeServer()
  const ctx = fakeCtx(server)
  const url = pathToFileURL(fileURLToPath(new URL('../lib/resident.js', import.meta.url))).href
  const again = await import(`${url}?reload=1`)
  registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('first') }, 'x: /x/api')
  assert.doesNotThrow(
    () =>
      again.registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('second') }, 'x: /x/api'),
    'process-level registry survives module re-evaluation',
  )
  assert.equal(server.routes.get('/x/api').handler(), 'second')
})

test('没有 webServer 时是安全的 no-op', () => {
  const ctx = fakeCtx(undefined)
  const dispose = registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('a') }, 'x: /x/api')
  assert.doesNotThrow(() => dispose(), 'disposer is callable')
  assert.equal(ctx.effects.length, 0, 'no effect registered')
})

test('effect 未同步执行时兜底直接注册（路由必须可达）', () => {
  const server = fakeServer()
  const ctx = {
    webServer: server,
    // 宿主/桩的 effect 只登记、不立即执行 execute
    effect() {},
  }
  registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('a') }, 'x: /x/api')
  assert.deepEqual([...server.routes.keys()], ['/x/api'], 'fallback direct registration')
})

test('显式传入 webServer 时使用该实例（root 上读不到服务的宿主）', () => {
  const server = fakeServer()
  const ctx = fakeCtx(undefined)
  registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('a') }, 'x: /x/api', server)
  assert.deepEqual([...server.routes.keys()], ['/x/api'])
})

test('宿主路由表残留同 path（旧实例 disposer 丢失）时接管并重新注册', () => {
  const server = fakeServer()
  const ctx = fakeCtx(server)
  // 模拟上一轮插件实例留下的常驻 route：宿主表里有，但本进程注册表没有它的 disposer
  server.prefixes.set('/x/api', { kind: 'prefix', path: '/x/api', handler: handlerOf('stale') })
  assert.doesNotThrow(
    () => registerResidentRoute(ctx, { kind: 'prefix', path: '/x/api', handler: handlerOf('fresh') }, 'x: /x/api'),
    'stale resident route must be rescued',
  )
  assert.equal(server.prefixes.get('/x/api').handler(), 'fresh', 'handler from the newest instance')
  assert.equal(ctx.effects.filter((e) => e.disposed).length, 0)
})
