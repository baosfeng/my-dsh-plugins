// ── format：读数格式化与展示文案 ───────────────────────────────────────
const WEEKDAY_NAMES: string[] = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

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

function formatDate(now: number): string {
  if (!Number.isFinite(now) || now <= 0) return '—'
  const date = new Date(now)
  const day = date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate())
  return day + ' ' + WEEKDAY_NAMES[date.getDay()]
}

function formatTimeZone(now: number): string {
  try {
    if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') return '—'
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (typeof zone !== 'string' || zone === '') return '—'
    if (!Number.isFinite(now) || now <= 0) return zone
    const offset = -new Date(now).getTimezoneOffset()
    const sign = offset >= 0 ? '+' : '-'
    const abs = Math.abs(offset)
    const minutes = abs % 60
    return zone + ' (UTC' + sign + Math.floor(abs / 60) + (minutes > 0 ? ':' + pad2(minutes) : '') + ')'
  } catch {
    return '—'
  }
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes === 0) return '0 B'
  const gb = bytes / 1073741824
  if (gb >= 1) return gb.toFixed(1) + ' GB'
  return Math.round(bytes / 1048576) + ' MB'
}

function formatRate(bytesPerSec: number | null): string {
  if (bytesPerSec === null || !Number.isFinite(bytesPerSec) || bytesPerSec < 0) return '—'
  if (bytesPerSec < 1024) return Math.round(bytesPerSec) + ' B/s'
  if (bytesPerSec < 1048576) return (bytesPerSec / 1024).toFixed(1) + ' KB/s'
  if (bytesPerSec < 1073741824) return (bytesPerSec / 1048576).toFixed(1) + ' MB/s'
  return (bytesPerSec / 1073741824).toFixed(1) + ' GB/s'
}

function formatRateCompact(bytesPerSec: number | null): string {
  if (bytesPerSec === null || !Number.isFinite(bytesPerSec) || bytesPerSec < 0) return '—'
  if (bytesPerSec < 1024) return Math.round(bytesPerSec) + 'B'
  if (bytesPerSec < 1048576) return Math.round(bytesPerSec / 1024) + 'K'
  if (bytesPerSec < 1073741824) return (bytesPerSec / 1048576).toFixed(1) + 'M'
  return (bytesPerSec / 1073741824).toFixed(1) + 'G'
}

function batteryStateText(state: BatteryState): string {
  if (state === 'charging') return TEXT.batteryStateCharging
  if (state === 'discharging') return TEXT.batteryStateDischarging
  if (state === 'full') return TEXT.batteryStateFull
  if (state === 'ac') return TEXT.batteryStateAc
  return '—'
}

function batteryRemainingText(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return '—'
  const total = Math.round(minutes)
  const hours = Math.floor(total / 60)
  const mins = total % 60
  if (hours > 0) return hours + 'h ' + mins + 'm'
  return mins + 'm'
}

function formatLoad(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '—'
}

function formatLoads(system: SnapshotSystem): string {
  const entries: Array<[string, number | null]> = [
    ['1m', system.load1],
    ['5m', system.load5],
    ['15m', system.load15],
  ]
  if (entries.every((entry) => entry[1] === null)) return '—'
  return entries.map((entry) => entry[0] + ' ' + (entry[1] === null ? '—' : formatLoad(entry[1]))).join(' · ')
}

function formatUptime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '—'
  const total = Math.floor(seconds)
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (days > 0) return days + 'd ' + hours + 'h'
  if (hours > 0) return hours + 'h ' + minutes + 'm'
  if (minutes > 0) return minutes + 'm'
  return total + 's'
}

function formatStatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const seconds = ms / 1000
  if (seconds < 60) return String(Math.round(seconds * 10) / 10) + 's'
  const whole = Math.round(seconds)
  return Math.floor(whole / 60) + 'm' + (whole % 60) + 's'
}

function formatSpeed(tokens: number, ms: number): string {
  if (!Number.isFinite(tokens) || !Number.isFinite(ms) || tokens <= 0 || ms <= 0) return '—'
  const tps = tokens / (ms / 1000)
  if (!Number.isFinite(tps)) return '—'
  if (tps >= 1000) return (tps / 1000).toFixed(1) + 'k tok/s'
  return Math.round(tps) + ' tok/s'
}

function formatLastCommit(commit: GitCommit | null, now: number): string {
  if (commit === null) return '—'
  const subject = commit.subject === '' ? '—' : commit.subject
  return commit.hash + ' · ' + formatStartTime(commit.time, now) + ' · ' + subject
}

function statNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function normalizeSessionStats(raw: unknown): SessionStatsValue | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const src = raw as Record<string, unknown>
  return {
    turns: statNumber(src.turns),
    steps: statNumber(src.steps),
    llmMs: statNumber(src.llmMs),
    toolMs: statNumber(src.toolMs),
    ttftMs: statNumber(src.ttftMs),
    ttftSteps: statNumber(src.ttftSteps),
    decodeMs: statNumber(src.decodeMs),
    decodeTokens: statNumber(src.decodeTokens),
  }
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

function connectionStatusText(offline: boolean, keepLast: boolean): string {
  if (!offline) return TEXT.online
  return keepLast ? TEXT.offlineReconnecting : TEXT.offlineNoRetain
}

function hasRetainedData(snapshot: StatusSnapshot | null, offline: boolean, config: StatusBarConfig): boolean {
  return snapshot !== null && (!offline || config.keepLastWhileOffline)
}

function connectionReadout(offline: boolean, keepLast: boolean): { full: string; compact: string } {
  return { full: connectionStatusText(offline, keepLast), compact: offline ? TEXT.offlineShort : TEXT.online }
}

type PillReadoutValue = { full: string; compact: string }

function valueReadout(value: string): PillReadoutValue {
  return { full: value, compact: value }
}

function gitReadout(snapshot: StatusSnapshot): PillReadoutValue {
  const compact = snapshot.gitState === 'ok' && snapshot.git !== null ? String(snapshot.git.counts.total) : '—'
  return { full: gitSummaryLabel(snapshot), compact }
}

function cpuReadout(snapshot: StatusSnapshot): PillReadoutValue {
  const value = cpuValueText(snapshot)
  return { full: TEXT.cpu + ' ' + value, compact: value }
}

function sessionReadout(snapshot: StatusSnapshot, now: number): PillReadoutValue {
  return valueReadout(formatDuration(Math.max(0, now - snapshot.session.createdAt)))
}

function memoryReadout(snapshot: StatusSnapshot): PillReadoutValue {
  const value = snapshot.system.memUsedPct + '%'
  return { full: TEXT.memory + ' ' + value, compact: value }
}

function diskReadout(snapshot: StatusSnapshot): PillReadoutValue {
  if (snapshot.disk === null) return { full: TEXT.diskTitle + ' —', compact: '—' }
  const value = snapshot.disk.usedPct + '%'
  return { full: TEXT.diskTitle + ' ' + value, compact: value }
}

function batteryReadout(snapshot: StatusSnapshot): PillReadoutValue {
  if (snapshot.battery === null) return { full: TEXT.batteryTitle + ' —', compact: '—' }
  const value = snapshot.battery.pct + '%'
  const prefix = snapshot.battery.state === 'charging' ? TEXT.batteryStateCharging : TEXT.batteryTitle
  return { full: prefix + ' ' + value, compact: value }
}

function networkReadout(snapshot: StatusSnapshot): PillReadoutValue {
  const net = snapshot.network
  if (net === null || net.rxRateBps === null || net.txRateBps === null) {
    return { full: TEXT.networkTitle + ' —', compact: '—' }
  }
  return {
    full: '↑ ' + formatRate(net.txRateBps) + ' · ↓ ' + formatRate(net.rxRateBps),
    compact: formatRateCompact(net.txRateBps) + '/' + formatRateCompact(net.rxRateBps),
  }
}

function dataReadout(id: ItemId, snapshot: StatusSnapshot, now: number): PillReadoutValue {
  if (id === 'git') return gitReadout(snapshot)
  if (id === 'cpu') return cpuReadout(snapshot)
  if (id === 'session') return sessionReadout(snapshot, now)
  if (id === 'memory') return memoryReadout(snapshot)
  if (id === 'disk') return diskReadout(snapshot)
  if (id === 'battery') return batteryReadout(snapshot)
  if (id === 'network') return networkReadout(snapshot)
  return valueReadout(formatClockTime(now, false))
}

/** 独立胶囊读数（胶囊、设置页预览共用）。 */
function pillReadout(
  id: ItemId,
  snapshot: StatusSnapshot | null,
  offline: boolean,
  config: StatusBarConfig,
  now: number,
): { full: string; compact: string } {
  if (id === 'connection') return connectionReadout(offline, config.keepLastWhileOffline)
  if (id === 'clock') {
    const value = formatClockTime(now, false)
    return { full: value, compact: value }
  }
  if (offline && !config.keepLastWhileOffline) return { full: '—', compact: '—' }
  if (snapshot === null) return { full: '—', compact: '—' }
  return dataReadout(id, snapshot, now)
}

function errorText(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message
  if (typeof error === 'string' && error !== '') return error
  return '未知错误'
}
