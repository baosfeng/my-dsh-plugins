/**
 * dsh-my-context — DSH 运行时类型声明（server 端）。
 *
 * 手写最小契约：插件只用 ctx 的少量 API（on / effect / get / webServer）。
 * DSH 运行时模块（cordis / webServer）由宿主提供，本声明是插件与运行时
 * 之间的类型契约——新 TS 插件照抄本文件，按需扩展。
 *
 * 说明：本文件是 .d.ts（纯类型，无产物输出）；server 端源码经
 * `import type { ... } from './types.js'` 引用（nodenext 的 .js → .d.ts 映射）。
 */

/** Cordis 事件监听器（DSH 事件如 session/created、agent/status）。 */
export type EventHandler = (...args: unknown[]) => void

/** DSH server 端 Context（cordis Context 的最小契约）。 */
export interface DshContext {
  /**
   * 监听 DSH 事件；返回 disposer。
   * @param options - cordis 监听器选项；`global: true` 跳过 scope 过滤。
   */
  on(event: string, handler: EventHandler, options?: { global?: boolean }): () => void
  /** cordis 根 Context：会话事件在 root 派发，且 root fiber 常驻（issue #242）。 */
  root?: DshContext
  /** 注册副作用（返回 disposer 的注册函数直接返回其返回值）。 */
  effect(callback: () => void | (() => void), label?: string): void
  /** 读取可选服务（未加载返回 undefined）。 */
  get<T>(name: string): T | undefined
  /** webServer 服务（inject 声明后可用）。 */
  webServer?: WebServerService
  /** logger 服务 */
  logger?: {
    warn(msg: string): void
    info(msg: string): void
    error(msg: string): void
  }
}

/** webServer 服务（HTTP 路由注册）。 */
export interface WebServerService {
  /** 监听地址字面量（DSH 0.2.1+；信任围栏的 bindHost 来源）。 */
  host?: string
  register(options: {
    kind: 'prefix'
    path: string
    /** 路由鉴权档位：缺省（0.3.0 起）为 'required'；本插件显式 'anonymous'。 */
    auth?: 'anonymous' | 'required'
    handler: (request: ServerRequest, response: ServerResponse) => void
  }): () => void
}

/** DSH HTTP 请求（node:http IncomingMessage 的最小契约）。 */
export interface ServerRequest {
  url?: string
  method?: string
  headers: Record<string, string | string[] | undefined>
}

/** DSH HTTP 响应（node:http ServerResponse 的最小契约）。 */
export interface ServerResponse {
  writeHead(statusCode: number, headers?: Record<string, string>): void
  end(chunk?: string): void
}
