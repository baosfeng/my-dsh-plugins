// ── format：读数格式化与展示文案 ───────────────────────────────────────
function pad2(value: number): string {
  return value < 10 ? '0' + value : String(value)
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  if (totalSec < 60) return totalSec + 's'
  const minutes = Math.floor(totalSec / 60)
  if (minutes < 60) return minutes + 'm'
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours + 'h ' + (minutes % 60) + 'm'
  const days = Math.floor(hours / 24)
  return days + 'd ' + (hours % 24) + 'h'
}

function formatClockTime(timestamp: number, withSeconds: boolean): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—'
  const date = new Date(timestamp)
  const base = pad2(date.getHours()) + ':' + pad2(date.getMinutes())
  return withSeconds ? base + ':' + pad2(date.getSeconds()) : base
}

function formatStartTime(timestamp: number, now: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—'
  const date = new Date(timestamp)
  const today = new Date(now)
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  const time = pad2(date.getHours()) + ':' + pad2(date.getMinutes())
  if (sameDay) return time
  return pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' + time
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 GB'
  const gb = bytes / 1073741824
  if (gb >= 1) return gb.toFixed(1) + ' GB'
  return Math.round(bytes / 1048576) + ' MB'
}

function formatLoad(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '—'
}

function platformLabel(platform: string): string {
  if (platform === 'darwin') return 'macOS'
  if (platform === 'win32') return 'Windows'
  if (platform === 'linux') return 'Linux'
  return platform === '' ? '—' : platform
}

function basenameOf(path: string | null): string {
  if (path === null || path === '') return ''
  const parts = path.split(/[\\/]/).filter((part) => part !== '')
  return parts.length > 0 ? parts[parts.length - 1] : ''
}

function isEnabled(config: StatusBarConfig, id: ItemId): boolean {
  const item = config.items.find((entry) => entry.id === id)
  return item !== undefined && item.enabled
}

function gitStateText(state: GitState): string {
  if (state === 'no-cwd') return TEXT.noCwd
  if (state === 'not-repo') return TEXT.notRepo
  if (state === 'error') return TEXT.gitUnavailable
  return ''
}

function gitSummaryLabel(snapshot: StatusSnapshot): string {
  if (snapshot.gitState !== 'ok' || snapshot.git === null) return gitStateText(snapshot.gitState)
  const branch = snapshot.git.branch !== null ? snapshot.git.branch : snapshot.git.detached ? TEXT.detached : 'git'
  return branch + ' · ' + snapshot.git.counts.total + ' 变更'
}

function cpuValueText(snapshot: StatusSnapshot): string {
  const pct = snapshot.system.cpuPct
  return pct === null ? '—' : pct + '%'
}

function errorText(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message
  if (typeof error === 'string' && error !== '') return error
  return '未知错误'
}
