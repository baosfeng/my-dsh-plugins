/**
 * dsh-my-status-bar — host runtime contracts (minimal server-side surface).
 *
 * The plugin depends on webServer + sessions (declared in inject); sessionQuery
 * and sessionPersistence are optional lookups via ctx.get(name, false).
 */

export interface IncomingHeaders {
  [name: string]: string | string[] | undefined
}

export interface ServerRequest extends AsyncIterable<string> {
  url?: string
  method?: string
  headers: IncomingHeaders
}

export interface ServerResponse {
  writeHead(statusCode: number, headers?: Record<string, string | number | readonly string[]>): void
  end(chunk?: string): void
}

export interface Logger {
  warn(message: string): void
  info?(message: string): void
  error?(message: string): void
}

export interface SessionHeader {
  id?: string
  createdAt?: number
  cwd?: string
}

export interface SessionLike {
  header?: SessionHeader
}

export interface SessionsService {
  get(id: string): SessionLike | undefined
  list?(): SessionLike[]
}

export interface SessionQueryService {
  listSessions(signal?: AbortSignal): Promise<ReadonlyArray<{ header?: SessionHeader }>>
}

export interface SessionPersistenceService {
  stat(id: string, options?: { signal?: AbortSignal }): Promise<{ header?: SessionHeader } | undefined>
}

export interface WebServerRoute {
  kind: 'prefix'
  path: string
  auth?: 'anonymous' | 'required'
  handler: (request: ServerRequest, response: ServerResponse) => void | Promise<void>
}

export interface WebServerService {
  register(options: WebServerRoute): () => void
}

export interface DshContext {
  webServer?: WebServerService
  sessions?: SessionsService
  logger?: Logger
  effect?: (execute: () => (() => void) | void, label?: string) => unknown
  on?: (name: string, listener: (...args: never[]) => unknown) => unknown
  get?: (name: string, strict?: boolean) => unknown
}
