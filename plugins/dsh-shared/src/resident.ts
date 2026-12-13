/**
 * dsh-shared — 常驻路由注册（跨模块实例安全的 webServer 路由表）。
 *
 * **为什么需要它**：profile 插件的 fiber 会被 loader 回收，注册在插件自身 ctx 上的
 * `ctx.effect(() => webServer.register(…))` 会静默消失（路由已注册但随后 404、无报错）。
 * 修法是把路由挂到常驻 root 上；但 HMR 重载会**丢弃 ES 模块缓存并重新求值插件模块**，
 * 模块级的去重表（WeakMap / Map）随之重置，旧注册却因为挂在 root 上永不被回收 ——
 * 第二次注册撞上宿主的 `webserver: duplicate prefix route`，插件 entry 报「1 异常」。
 *
 * 本模块把注册表放在**进程级**（`globalThis[Symbol.for(...)]`）并按 **webServer 实例**
 * 分区：HMR 重新求值后仍能取到旧注册，先撤旧再注册，路由永远指向最新实例的 handler。
 *
 * 用法：
 * ```ts
 * import { registerResidentRoute, rootContext } from 'dsh-shared'
 * registerResidentRoute(rootContext(ctx), { kind: 'prefix', path: '/x/api', handler }, 'x: /x/api')
 * ```
 */

/** 宿主 Web 路由的最小契约（与 `@deepseek-ai/dsh-host-webserver` 的 WebRoute 结构一致）。 */
export interface ResidentWebRoute {
  kind: 'prefix'
  path: string
  /** 0.3.0 起宿主缺省 required；面向本机/受信代理的路由可显式 anonymous。 */
  auth?: 'anonymous' | 'required'
  handler: (request: never, response: never) => void | Promise<void>
}

/** 注册承载：常驻 root 上下文的最小契约（`webServer` + `effect`）。 */
export interface ResidentRouteContext {
  webServer?: { register(route: ResidentWebRoute): () => void }
  effect?: (execute: () => (() => void) | void, label?: string) => unknown
}

/** 路由注册表的进程级符号键（`Symbol.for` 跨模块实例 / 跨 realm 稳定）。 */
const REGISTRY: symbol = Symbol.for('dsh-shared/resident-routes')

/** 每个 webServer 实例 → 「路由 path → 撤销函数」。 */
type RouteTables = WeakMap<object, Map<string, () => void>>

/** 取（必要时创建）进程级注册表。 */
function routeTables(): RouteTables {
  const holder = globalThis as unknown as Record<symbol, RouteTables | undefined>
  holder[REGISTRY] ??= new WeakMap()
  return holder[REGISTRY]
}

/**
 * 注册一条常驻路由：同 path 的旧注册（上一个插件实例 / 上一次 apply）先撤销再注册。
 *
 * @param ctx - 常驻 root 上下文（用 `rootContext(ctx)` 解析，别传插件自身 fiber）。
 * @param route - 宿主 `webServer.register` 的入参。
 * @param label - effect 标签（宿主日志里可见）。
 * @param webServer - 已解析的 webServer 服务（root 上读不到时由调用方显式提供）。
 * @returns 撤销函数：移除路由 + 撤销 root effect；被后来者替换后再调用无副作用。
 */
export function registerResidentRoute(
  ctx: ResidentRouteContext,
  route: ResidentWebRoute,
  label: string,
  webServer: ResidentRouteContext['webServer'] = ctx.webServer,
): () => void {
  if (webServer === undefined) return () => {}
  const tables = routeTables()
  const table = tables.get(webServer) ?? new Map<string, () => void>()
  tables.set(webServer, table)
  // 先撤旧注册：HMR 重载时旧模块实例的路由仍在 root 上，不撤就会 duplicate。
  table.get(route.path)?.()

  let disposeRoute: (() => void) | undefined
  const disposeEffect = ctx.effect?.(() => {
    disposeRoute = webServer.register(route)
    return disposeRoute
  }, label)
  // effect 未同步执行的宿主/桩：直接注册兜底，保证路由可达。
  disposeRoute ??= webServer.register(route)

  const disposer = (): void => {
    // 已被后来者替换：旧 route 在替换时就撤过，这里不再重复。
    if (table.get(route.path) !== disposer) return
    table.delete(route.path)
    disposeRoute?.()
    if (typeof disposeEffect === 'function') disposeEffect()
  }
  table.set(route.path, disposer)
  return disposer
}
