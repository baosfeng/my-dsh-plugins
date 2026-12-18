/**
 * dsh-my-memory — DSH 运行时类型声明（server 端）。
 *
 * 手写最小契约：插件只用 ctx 的少量 API（on / effect / get / webServer）。
 * DSH 运行时模块（cordis / webServer）由宿主提供，本声明是插件与运行时
 * 之间的类型契约——新 TS 插件照抄本文件，按需扩展。
 *
 * 信任源（DSH 0.2.1）：宿主移除了 `webRuntime`，可信权威改由
 * `webStartup.trustedHosts` + `webServer.host` 提供（dsh-shared
 * createTrustFence）；旧宿主仍回退 webRuntime。
 *
 * 说明：本文件是 .d.ts（纯类型，无产物输出）；server 端源码经
 * `import type { ... } from './types.js'` 引用（nodenext 的 .js → .d.ts 映射）。
 */

/** Cordis 事件监听器（DSH 事件如 session/created、agent/status）。 */
export type EventHandler = (...args: any[]) => void

/** DSH server 端 Context（cordis Context 的最小契约）。 */
export interface DshContext {
  /** 监听 DSH 事件；返回 disposer。 */
  on(event: string, handler: EventHandler): () => void
  /** 注册副作用（返回 disposer 的注册函数直接返回其返回值）。 */
  effect(callback: () => void | (() => void), label?: string): void
  /** 读取可选服务（未加载返回 undefined）。 */
  get<T>(name: string): T | undefined
  /** webServer 服务（inject 声明后可用）。 */
  webServer?: WebServerService
  /** 旧宿主（≤0.2.0）的 webRuntime 服务；DSH 0.2.1 已移除，仅兼容兜底。 */
  webRuntime?: WebRuntimeService
  /** sessions 服务（会话管理）。 */
  sessions?: SessionsService
  /** systemPrompt 服务（系统提示词管理）。 */
  systemPrompt?: SystemPromptService
  /** tools 服务（工具管理）。 */
  tools?: ToolsService
  /** logger 服务（日志）。 */
  logger?: LoggerService
}

/** webServer 服务（HTTP 路由注册 + 监听地址）。 */
export interface WebServerService {
  /** 监听地址字面量（DSH 0.2.1 起为具体 IP；信任围栏据此放行浏览器直连）。 */
  host?: string
  register(options: {
    kind: 'prefix'
    path: string
    /** 路由鉴权档位：缺省（0.3.0 起）为 'required'；本插件显式 'anonymous'。 */
    auth?: 'anonymous' | 'required'
    handler: (request: ServerRequest, response: ServerResponse) => void
  }): () => void
}

/** 旧宿主（≤0.2.0）的 webRuntime 服务；DSH 0.2.1 已移除。 */
export interface WebRuntimeService {
  trustedHosts: string[]
}

/**
 * PTC 运行时服务（宿主可选挂载；非 PTC 部署没有这个服务）。
 * 只用到 retainsState 一个字段：它精确等于「程序变量是否跨调用保留」。
 */
export interface PtcRuntimeLike {
  /** true = 跨调用保留程序内存（persistent-in-memory / scriptPersistence）。 */
  readonly retainsState: boolean
}

/** 会话信息接口。 */
export interface SessionInfo {
  header?: {
    cwd?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

/** sessions 服务（会话管理）。 */
export interface SessionsService {
  get(id: string): SessionInfo | undefined
}

/** systemPrompt 服务（系统提示词管理）。 */
export interface SystemPromptService {
  /** 添加系统提示词片段；返回 disposer。 */
  add(content: string, priority?: number): () => void
  /** 注册一个系统提示词 section（provider 模式）。 */
  section(options: {
    name: string
    order: number
    text: () => string
    interpolate?: boolean
    replacement?: string
  }): () => void
}

/** tools 服务（工具管理）。 */
export interface ToolsService {
  /** 注册工具；返回 disposer。 */
  register(options: {
    name: string
    description: string
    parameters?: unknown
    execute: (params: any, exec: any) => Promise<any>
  }): () => void
  /** 注册工具执行前钩子。 */
  on(event: 'tools/pre-execute', handler: (exec: any, next: () => Promise<any>) => any): () => void
}

/** logger 服务（日志）。 */
export interface LoggerService {
  warn(msg: string): void
  info(msg: string): void
  error(msg: string): void
}

/** DSH HTTP 请求（node:http IncomingMessage 的最小契约）。 */
export interface ServerRequest {
  url?: string
  headers: Record<string, string | string[] | undefined>
  method?: string
  [Symbol.asyncIterator](): AsyncIterator<string>
}

/** DSH HTTP 响应（node:http ServerResponse 的最小契约）。 */
export interface ServerResponse {
  writeHead(statusCode: number, headers?: Record<string, string>): void
  end(chunk?: string): void
}

/** 记忆条目结构。 */
export interface MemoryEntry {
  id: string
  content: string
  category?: string
  source?: string
  confidence?: number
  updatedAt?: string
  relatedIds?: string[]
  history?: Array<{
    content: string
    updatedAt: string
    category?: string
  }>
  status?: 'active' | 'archived' | 'pending'
}

/** 记忆存储结构。 */
export interface MemoryStore {
  entries: MemoryEntry[]
  version: number
  lastUpdated: string
}
