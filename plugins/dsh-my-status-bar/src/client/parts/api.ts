// ── api：/my-status-bar/api 的请求与防御式归一化 ───────────────────────
const API_BASE = '/my-status-bar/api'
const SNAPSHOT_TIMEOUT_MS = 4000
const CONFIG_TIMEOUT_MS = 6000

interface ApiEnvelope {
  ok?: unknown
  value?: unknown
  error?: unknown
  message?: unknown
}

function apiErrorMessage(raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (raw === null || typeof raw !== 'object') return ''
  const message = (raw as { message?: unknown }).message
  return typeof message === 'string' ? message : ''
}

function apiBodyMessage(body: unknown, fallback: string): string {
  if (body === null || typeof body !== 'object') return fallback
  const source = body as ApiEnvelope
  const fromError = apiErrorMessage(source.error)
  if (fromError !== '') return fromError
  const fromBody = apiErrorMessage(source.message)
  return fromBody === '' ? fallback : fromBody
}

function apiRequest(
  path: string,
  init: RequestInit | undefined,
  timeoutMs: number,
  fallback: string,
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const external = init?.signal ?? undefined
  const onAbort = (): void => controller.abort()
  if (external !== undefined && external !== null) {
    if (external.aborted) controller.abort()
    else external.addEventListener('abort', onAbort, { once: true })
  }
  const headers = { accept: 'application/json', ...((init?.headers ?? {}) as Record<string, string>) }
  return fetch(API_BASE + path, {
    ...(init ?? {}),
    headers,
    signal: controller.signal,
    credentials: 'same-origin',
    cache: 'no-store',
  })
    .then(async (response) => {
      let body: unknown = null
      try {
        body = await response.json()
      } catch {
        body = null
      }
      if (!response.ok || body === null || typeof body !== 'object' || (body as ApiEnvelope).ok !== true) {
        throw new Error(apiBodyMessage(body, fallback))
      }
      return (body as ApiEnvelope).value
    })
    .finally(() => {
      clearTimeout(timer)
      if (external !== undefined && external !== null) external.removeEventListener('abort', onAbort)
    })
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeCounts(raw: unknown): GitCounts {
  const src = isObjectRecord(raw) ? raw : {}
  return {
    modified: asNumber(src.modified, 0),
    added: asNumber(src.added, 0),
    deleted: asNumber(src.deleted, 0),
    untracked: asNumber(src.untracked, 0),
    staged: asNumber(src.staged, 0),
    unstaged: asNumber(src.unstaged, 0),
    total: asNumber(src.total, 0),
  }
}

function normalizeGitFiles(raw: unknown): GitFileEntry[] {
  if (!Array.isArray(raw)) return []
  const files: GitFileEntry[] = []
  for (const entry of raw) {
    if (files.length >= 8) break
    if (!isObjectRecord(entry) || typeof entry.path !== 'string') continue
    files.push({ path: entry.path, status: asString(entry.status, 'M') })
  }
  return files
}

function normalizeLastCommit(raw: unknown): GitCommit | null {
  if (!isObjectRecord(raw)) return null
  if (typeof raw.hash !== 'string' || raw.hash === '') return null
  if (typeof raw.time !== 'number' || !Number.isFinite(raw.time)) return null
  return {
    hash: raw.hash,
    time: raw.time,
    subject: asString(raw.subject, ''),
  }
}

function normalizeGit(raw: unknown): GitInfo | null {
  if (!isObjectRecord(raw)) return null
  return {
    root: asString(raw.root, ''),
    repo: asString(raw.repo, ''),
    branch: typeof raw.branch === 'string' ? raw.branch : null,
    upstream: typeof raw.upstream === 'string' && raw.upstream !== '' ? raw.upstream : null,
    detached: raw.detached === true,
    ahead: asNumber(raw.ahead, 0),
    behind: asNumber(raw.behind, 0),
    counts: normalizeCounts(raw.counts),
    files: normalizeGitFiles(raw.files),
    lastCommit: normalizeLastCommit(raw.lastCommit),
  }
}

function normalizeCpuHistory(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  const out: number[] = []
  for (const entry of raw) {
    if (typeof entry !== 'number' || !Number.isFinite(entry)) continue
    out.push(Math.max(0, Math.min(100, Math.round(entry))))
  }
  return out.slice(-12)
}

function normalizeSystem(raw: unknown): SnapshotSystem {
  const src = isObjectRecord(raw) ? raw : {}
  return {
    cpuPct: asNullableNumber(src.cpuPct),
    cpuCount: asNumber(src.cpuCount, 0),
    load1: asNullableNumber(src.load1),
    load5: asNullableNumber(src.load5),
    load15: asNullableNumber(src.load15),
    memUsedPct: asNumber(src.memUsedPct, 0),
    memUsedBytes: asNumber(src.memUsedBytes, 0),
    memFreeBytes: asNullableNumber(src.memFreeBytes),
    memTotalBytes: asNumber(src.memTotalBytes, 0),
    platform: asString(src.platform, ''),
    cpuModel: typeof src.cpuModel === 'string' ? src.cpuModel : null,
    uptimeSec: asNullableNumber(src.uptimeSec),
    cpuHistory: normalizeCpuHistory(src.cpuHistory),
  }
}

function normalizeSession(raw: unknown): SnapshotSession {
  if (!isObjectRecord(raw)) throw new Error('状态栏会话数据缺失')
  if (typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt)) {
    throw new Error('状态栏会话开始时间缺失')
  }
  return {
    id: asString(raw.id, ''),
    createdAt: raw.createdAt,
    cwd: typeof raw.cwd === 'string' ? raw.cwd : null,
  }
}

function normalizeGitState(raw: unknown): GitState {
  if (raw === 'ok' || raw === 'no-cwd' || raw === 'not-repo' || raw === 'error') return raw
  return 'error'
}

function normalizeDisk(raw: unknown): SnapshotDisk | null {
  if (!isObjectRecord(raw)) return null
  return {
    usedPct: Math.max(0, Math.min(100, Math.round(asNumber(raw.usedPct, 0)))),
    usedBytes: asNumber(raw.usedBytes, 0),
    freeBytes: asNumber(raw.freeBytes, 0),
    totalBytes: asNumber(raw.totalBytes, 0),
    mount: asString(raw.mount, ''),
  }
}

function batteryStateOf(raw: unknown): BatteryState {
  if (raw === 'charging' || raw === 'discharging' || raw === 'full' || raw === 'ac' || raw === 'unknown') return raw
  return 'unknown'
}

function normalizeBattery(raw: unknown): SnapshotBattery | null {
  if (!isObjectRecord(raw)) return null
  return {
    pct: Math.max(0, Math.min(100, Math.round(asNumber(raw.pct, 0)))),
    state: batteryStateOf(raw.state),
    remainingMin: asNullableNumber(raw.remainingMin),
    source: asString(raw.source, ''),
  }
}

function normalizeNetwork(raw: unknown): SnapshotNetwork | null {
  if (!isObjectRecord(raw)) return null
  return {
    iface: asString(raw.iface, ''),
    rxBytes: asNumber(raw.rxBytes, 0),
    txBytes: asNumber(raw.txBytes, 0),
    rxRateBps: asNullableNumber(raw.rxRateBps),
    txRateBps: asNullableNumber(raw.txRateBps),
  }
}

function normalizeSnapshot(raw: unknown): StatusSnapshot {
  if (!isObjectRecord(raw)) throw new Error('状态栏数据格式异常')
  return {
    sampledAt: asNumber(raw.sampledAt, Date.now()),
    session: normalizeSession(raw.session),
    system: normalizeSystem(raw.system),
    git: normalizeGit(raw.git),
    gitState: normalizeGitState(raw.gitState),
    disk: normalizeDisk(raw.disk),
    battery: normalizeBattery(raw.battery),
    network: normalizeNetwork(raw.network),
  }
}

function apiFetchSnapshot(sessionId: string, signal?: AbortSignal): Promise<StatusSnapshot> {
  const path = '/snapshot?sessionId=' + encodeURIComponent(sessionId)
  return apiRequest(path, { method: 'GET', signal }, SNAPSHOT_TIMEOUT_MS, '状态栏数据获取失败').then(normalizeSnapshot)
}

function apiFetchConfig(): Promise<StatusBarConfig> {
  return apiRequest('/config', { method: 'GET' }, CONFIG_TIMEOUT_MS, '配置读取失败').then(normalizeConfig)
}

function apiSaveConfig(config: StatusBarConfig): Promise<StatusBarConfig> {
  return apiRequest(
    '/config',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ config }),
    },
    CONFIG_TIMEOUT_MS,
    '配置保存失败',
  ).then(normalizeConfig)
}
