/**
 * dsh-my-guardian — /guardian/api HTTP surface: deferred registration (the
 * webServer service may mount after the guardian; poll ticks retry until it
 * appears), trust fence, method dispatch and the panel snapshot.
 */
import { readStagedFile, writeStagedFile } from './state.js'
import type { SharedContext, EntryRecord } from './state.js'
import type { MismatchIssue } from './dep-precheck.js'
import type { DshContext, ServerRequest, ServerResponse, WebServerService } from './types.js'
import { createTrustFence, readJsonBody, writeJson } from 'dsh-shared'

interface StagedEntry {
  id?: string
  name?: string
  config?: unknown
}

interface EntrySnapshot {
  id: string
  name: string
  attempts: number
  frozen: boolean
  lastError: string | null
  lastFailedAt: number | null
  /** 'dependency-missing' / 'dependency-mismatch' / 'code' / 'other'（#410 起细分）。 */
  failureType: string | null
  missingDeps: string[]
  /** 版本不满足的 peer：声明范围 vs 实装版本（#410，与 missingDeps 分开）。 */
  mismatchedDeps: MismatchIssue[]
  installHint: string | null
  status: string
  promotedAt?: number
}

interface SnapshotResult {
  safeMode: boolean
  staged: EntrySnapshot[]
  promoted: EntrySnapshot[]
  events: { time: number; type: string; message: string }[]
  startupIssues: unknown[]
  startupCheckedAt: number | null
  /** 预检跳过的宿主供给行数（#424 A′）：面板据此能区分「都查过」与「跳过 N 行」。 */
  startupSkippedHostRows: number
  /** 预检跳过说明（#424 A′）。 */
  startupNotes: string[]
}

/** Bind the API entry points to one guardian instance's shared state. */
export function createApi(ctx: DshContext, shared: SharedContext): Pick<SharedContext, 'ensureApi' | 'snapshot'> {
  return {
    ensureApi: () => ensureApi(ctx, shared),
    snapshot: () => snapshot(shared),
  }
}

/**
 * Register the /guardian/api routes once the webServer service appears
 * (optional surface; CLI profiles skip it). Retried on every poll tick.
 */
function ensureApi(ctx: DshContext, shared: SharedContext): void {
  if (shared.apiRegistered) return
  const webServer = ctx.get<WebServerService>('webServer')
  if (webServer === undefined) return
  // 信任源迁移（DSH 0.2.1 移除 webRuntime）：每次请求现读
  // webStartup.trustedHosts + webServer.host，旧宿主回退 webRuntime（dsh-shared 内部兼容）。
  const fence = createTrustFence(ctx)
  shared.apiRegistered = true
  try {
    ctx.effect(
      () =>
        webServer.register({
          kind: 'prefix',
          path: '/guardian/api',
          // 0.3.0 起宿主 WebRoute 缺省 required；本路由面向本机/受信代理，
          // 鉴权由自有 fence 承担，显式 anonymous 保持 0.2.x 契约。
          auth: 'anonymous',
          handler: (request: ServerRequest, response: ServerResponse) =>
            handleApiRequest(ctx, shared, fence, request, response),
        }),
      'dsh-my-guardian: /guardian/api routes',
    )
  } catch (error) {
    // registration failed: allow a later poll tick to retry
    shared.apiRegistered = false
    ctx.logger?.warn(
      `[dsh-my-guardian] api registration failed: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

/** Unified route handler: fence → method dispatch → 404/error fallback. */
async function handleApiRequest(
  ctx: DshContext,
  shared: SharedContext,
  fence: (request: ServerRequest) => boolean,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  if (!fence(request)) {
    writeJson(response, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden' } })
    return
  }
  const url = new URL(request.url ?? '/', 'http://dsh.internal')
  const method = url.pathname.startsWith('/guardian/api/') ? url.pathname.slice('/guardian/api/'.length) : ''
  try {
    // 启动扫描（loadState + promoted 挂载 + API 注册）完成前不派发：否则
    // retry/state 会读到"半加载"的空 state——CI 上实测变成 404 not found
    // （固定 sleep 赌 loadState 跑完，慢机器上必然偶发赌输）。
    await shared.bootPromise
    await dispatchApiMethod(ctx, shared, method, request, response)
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: { message: error instanceof Error ? error.message : String(error) },
    })
  }
}

/** Dispatch one API method to its handler; unknown methods get 404. */
async function dispatchApiMethod(
  ctx: DshContext,
  shared: SharedContext,
  method: string,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  if (method === 'state' && request.method === 'GET') {
    writeJson(response, 200, { ok: true, value: shared.snapshot() })
    return
  }
  if (request.method !== 'POST') {
    writeJson(response, 404, { ok: false, error: { message: 'unknown guardian API method' } })
    return
  }
  if (method === 'staged') {
    await handleStagedPost(ctx, shared, request, response)
    return
  }
  if (method === 'retry') {
    await handleRetryPost(ctx, shared, request, response)
    return
  }
  if (method === 'remove') {
    await handleRemovePost(ctx, shared, request, response)
    return
  }
  if (method === 'safemode') {
    await handleSafemodePost(ctx, shared, request, response)
    return
  }
  writeJson(response, 404, { ok: false, error: { message: 'unknown guardian API method' } })
}

/** POST /guardian/api/staged — add a candidate entry and mount it. */
async function handleStagedPost(
  _ctx: DshContext,
  shared: SharedContext,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  const payload = await readJsonBody(request as unknown as AsyncIterable<string>)
  const id = typeof payload.id === 'string' ? payload.id : ''
  const name = typeof payload.name === 'string' ? payload.name : ''
  if (id === '' || name === '') {
    writeJson(response, 400, { ok: false, error: { message: 'id and name are required' } })
    return
  }
  if (shared.conflictOf(id) !== null) {
    writeJson(response, 409, { ok: false, error: { message: `id "${id}" already in use` } })
    return
  }
  const entries = await readStagedFile(shared.stagedFile)
  if (entries.some((item) => (item as StagedEntry)?.id === id)) {
    writeJson(response, 409, {
      ok: false,
      error: { message: `"${id}" already in the staged file` },
    })
    return
  }
  entries.push({ id, name, ...(payload.config !== undefined ? { config: payload.config } : {}) })
  const writeError = await writeStagedFile(shared.stagedFile, entries)
  if (writeError !== null) throw writeError
  await shared.scanStaged()
  writeJson(response, 200, { ok: true, value: shared.snapshot() })
}

/** POST /guardian/api/retry — manual unfreeze of a staged/promoted entry. */
async function handleRetryPost(
  _ctx: DshContext,
  shared: SharedContext,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  const payload = await readJsonBody(request as unknown as AsyncIterable<string>)
  const id = typeof payload.id === 'string' ? payload.id : ''
  const outcome = await shared.retryEntry(id)
  if (outcome === null) {
    writeJson(response, 404, { ok: false, error: { message: `no such entry "${id}"` } })
  } else {
    writeJson(response, 200, { ok: true, value: { outcome } })
  }
}

/** POST /guardian/api/remove — drop an entry everywhere. */
async function handleRemovePost(
  _ctx: DshContext,
  shared: SharedContext,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  const payload = await readJsonBody(request as unknown as AsyncIterable<string>)
  const id = typeof payload.id === 'string' ? payload.id : ''
  await shared.removeEntry(id)
  writeJson(response, 200, { ok: true, value: shared.snapshot() })
}

/** POST /guardian/api/safemode — toggle safe mode (R5). */
async function handleSafemodePost(
  _ctx: DshContext,
  shared: SharedContext,
  request: ServerRequest,
  response: ServerResponse,
): Promise<void> {
  const payload = await readJsonBody(request as unknown as AsyncIterable<string>)
  const enabled = payload.enabled === true
  shared.state.safeMode = enabled
  shared.logEvent('safe-mode', enabled ? 'safe mode enabled' : 'safe mode disabled')
  if (enabled) {
    for (const id of [...shared.mounted]) await shared.unmount(id)
  } else {
    shared.attempted.clear()
    await shared.scanStaged()
    await shared.mountPromoted()
  }
  shared.persistSoon()
  writeJson(response, 200, { ok: true, value: shared.snapshot() })
}

/** One row for the panel: status + failure-classification fields (issue #86). */
function entrySnapshot(shared: SharedContext, id: string, record: EntryRecord, isStaged: boolean): EntrySnapshot {
  const status = shared.mounted.has(id)
    ? 'running'
    : record.frozen
      ? 'frozen'
      : record.attempts > 0
        ? 'failed'
        : 'pending'
  const item: EntrySnapshot = {
    id,
    name: record.name,
    attempts: record.attempts,
    frozen: record.frozen,
    lastError: record.lastError,
    lastFailedAt: record.lastFailedAt,
    failureType: record.failureType ?? null,
    missingDeps: record.missingDeps ?? [],
    mismatchedDeps: record.mismatchedDeps ?? [],
    installHint: record.installHint ?? null,
    status,
  }
  if (!isStaged) item.promotedAt = record.promotedAt
  return item
}

/** Snapshot for the panel (leaf values only). */
function snapshot(shared: SharedContext): SnapshotResult {
  const stagedList = Object.entries(shared.state.staged).map(([id, record]) => entrySnapshot(shared, id, record, true))
  const promotedList = Object.entries(shared.state.promoted).map(([id, record]) =>
    entrySnapshot(shared, id, record, false),
  )
  return {
    safeMode: shared.state.safeMode,
    staged: stagedList,
    promoted: promotedList,
    events: shared.state.events.slice(-10),
    // startup-roster pre-check report (issue #144): empty array = healthy
    startupIssues: Array.isArray(shared.startupIssues) ? shared.startupIssues : [],
    startupCheckedAt: typeof shared.startupCheckedAt === 'number' ? shared.startupCheckedAt : null,
    // #424 A′: 宿主供给行被跳过，但跳过本身必须可见（计数 + 说明）。
    startupSkippedHostRows: typeof shared.startupSkippedHostRows === 'number' ? shared.startupSkippedHostRows : 0,
    startupNotes: Array.isArray(shared.startupNotes) ? shared.startupNotes : [],
  }
}
