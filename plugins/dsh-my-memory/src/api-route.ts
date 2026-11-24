/**
 * dsh-my-memory — /my-memory/api route handler.
 *
 *  - GET  /my-memory/api/memory?scope=global → the global memory items
 *    (read-only). 项目记忆（scope=project）已整体移除：项目层该记的东西归
 *    agent 记忆的 projects/<id>/，那套有自己的端点与面板；
 *  - POST /my-memory/api/memory → a write operation (add / update / delete)
 *    on the global memory. Every write MUST carry `confirmed: true` — the
 *    user-consent marker the settings panel sets only after its custom
 *    confirmation UI (delete is red, save is green). A write without the
 *    marker is refused with 400: memory must never change silently.
 *  - GET  /my-memory/api/config → the entry-length guidance the settings
 *    panel uses for concise-input hints (`maxEntryLength`, `maxDescLength`,
 *    issue #105). Writes keep the FULL desc in storage — the panel and the
 *    injection summarize for display only.
 *
 * Every request passes the trust fence first; responses are JSON with
 * cache-control: no-cache.
 */
import { readJsonBody, writeError, writeJson } from 'dsh-shared'
import { routeAgentMemory } from './agent-memory/route.js'
import { routePrompts } from './prompts-route.js'
import { DEFAULT_MAX_DESC_LENGTH, DEFAULT_MAX_ENTRY_LENGTH } from './memory-text.js'
import type { StoreInstance } from './memory-types.js'
import type {
  ApiConfig,
  ApiHandlerParams,
  ApplyWriteResult,
  LoggerService,
  RouteRequestParams,
  ServerRequest,
  ServerResponse,
  WriteGateResult,
  WritePayload,
} from './api-route.types.js'

export function createApiHandler({
  globalStore,
  promptsStore,
  fence,
  config,
  logger,
  agentMemoryDeps,
}: ApiHandlerParams): (request: ServerRequest, response: ServerResponse) => Promise<void> {
  return async (request: ServerRequest, response: ServerResponse): Promise<void> => {
    if (!fence(request)) {
      writeJson(response, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden' } })
      return
    }
    const url = new URL(request.url ?? '/', 'http://dsh.internal')
    try {
      await routeRequest(url, request, response, { globalStore, promptsStore, config, logger, agentMemoryDeps })
    } catch (error) {
      writeError(response, error)
    }
  }
}

/** Dispatch one request to the matching handler by path + method. */
async function routeRequest(
  url: URL,
  request: ServerRequest,
  response: ServerResponse,
  { globalStore, promptsStore, config, logger, agentMemoryDeps }: RouteRequestParams,
): Promise<void> {
  // 提示词与 agent 记忆都是**独立端点**（不复用 /memory），分派在各自模块里。
  if (await routePrompts(url, request, response, { promptsStore, logger })) return
  if (await routeAgentMemory(url, request, response, agentMemoryDeps)) return
  if (await routeMeta(url, request, response, { config })) return
  if (await routeMemoryStore(url, request, response, { globalStore, logger })) return
  writeJson(response, 404, { ok: false, error: { message: 'unknown my-memory API method' } })
}

/** /config 元信息端点：与记忆数据无关，单独一组便于扩展。 */
async function routeMeta(
  url: URL,
  request: ServerRequest,
  response: ServerResponse,
  { config }: { config?: ApiConfig },
): Promise<boolean> {
  if (url.pathname.endsWith('/config') && request.method === 'GET') {
    handleConfig(config, response)
    return true
  }
  return false
}

/** /memory 的读写端点（全局记忆，写操作需 confirmed 标记）。 */
async function routeMemoryStore(
  url: URL,
  request: ServerRequest,
  response: ServerResponse,
  deps: { globalStore: StoreInstance; logger?: LoggerService },
): Promise<boolean> {
  if (!url.pathname.endsWith('/memory')) return false
  if (request.method === 'GET') {
    writeJson(response, 200, { ok: true, value: { items: deps.globalStore.list() } })
    return true
  }
  if (request.method === 'POST') {
    await handleWrite(request, response, deps.globalStore, deps.logger)
    return true
  }
  return false
}

/** GET /config — the entry-length guidance for the panel (issue #105). */
function handleConfig(config: ApiConfig | undefined, response: ServerResponse): void {
  writeJson(response, 200, {
    ok: true,
    value: {
      maxEntryLength: config?.maxEntryLength ?? DEFAULT_MAX_ENTRY_LENGTH,
      maxDescLength: config?.maxDescLength ?? DEFAULT_MAX_DESC_LENGTH,
    },
  })
}

/** POST /memory — add / update / delete, gated on the user-consent marker. */
async function handleWrite(
  request: ServerRequest,
  response: ServerResponse,
  globalStore: StoreInstance,
  logger?: LoggerService,
): Promise<void> {
  const payload = await readJsonBody(request)
  const gate = writeGate(payload)
  if (gate !== null) {
    writeJson(response, gate.status, { ok: false, error: { message: gate.message } })
    return
  }
  const outcome = await applyWrite(globalStore, payload)
  if (outcome !== null) {
    writeJson(response, outcome.status, { ok: false, error: { message: outcome.message } })
    return
  }
  logger?.info(`[dsh-my-memory] API 写操作完成（action=${payload.action}，itemId=${payload.id ?? ''}）`)
  writeJson(response, 200, { ok: true, value: { items: globalStore.list() } })
}

/** Validate the write payload; returns a rejection or null when it passes. */
function writeGate(payload: WritePayload): WriteGateResult | null {
  if (payload.confirmed !== true) {
    return { status: 400, message: 'write requires confirmed: true (user consent)' }
  }
  return null
}

/** Apply one write action to a store; returns a rejection or null on success. */
async function applyWrite(store: StoreInstance, payload: WritePayload): Promise<ApplyWriteResult | null> {
  if (payload.action === 'add') return applyAdd(store, payload)
  if (payload.action === 'update') return applyUpdate(store, payload)
  if (payload.action === 'delete') return applyDelete(store, payload)
  return { status: 400, message: 'action must be "add", "update" or "delete"' }
}

/** Add one memory item (desc required). The store mints the id, so it is
 *  written back into the payload — otherwise the write log would record an
 *  empty itemId for every add (the audit trail matters for delete/update). */
async function applyAdd(store: StoreInstance, payload: WritePayload): Promise<ApplyWriteResult | null> {
  const desc = typeof payload.desc === 'string' ? payload.desc.trim() : ''
  if (desc === '') return { status: 400, message: 'add requires a non-empty desc' }
  const item = await store.add({ desc })
  payload.id = item.id
  return null
}

/** Update one memory item's desc (id + desc required). */
async function applyUpdate(store: StoreInstance, payload: WritePayload): Promise<ApplyWriteResult | null> {
  const id = typeof payload.id === 'string' ? payload.id : ''
  const desc = typeof payload.desc === 'string' ? payload.desc.trim() : ''
  if (id === '' || desc === '') {
    return { status: 400, message: 'update requires id and a non-empty desc' }
  }
  if ((await store.update(id, { desc })) === null) return { status: 404, message: 'memory item not found' }
  return null
}

/** Delete one memory item (id required). */
async function applyDelete(store: StoreInstance, payload: WritePayload): Promise<ApplyWriteResult | null> {
  const id = typeof payload.id === 'string' ? payload.id : ''
  if (id === '') return { status: 400, message: 'delete requires an id' }
  if (!(await store.remove(id))) return { status: 404, message: 'memory item not found' }
  return null
}
