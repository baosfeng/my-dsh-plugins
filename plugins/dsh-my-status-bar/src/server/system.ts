/**
 * dsh-my-status-bar — system sampler (CPU ticks delta / memory / load / history).
 *
 * Request-driven only: no background timers. CPU delta baseline is taken at
 * apply; results are cached for 1s. CPU history is recorded only inside
 * snapshot() (last 60s, at most 12 integer percent points, bounded).
 */
import os from 'node:os'

export interface SystemSnapshot {
  cpuPct: number | null
  cpuCount: number
  load1: number | null
  load5: number | null
  load15: number | null
  memUsedPct: number
  memUsedBytes: number
  memFreeBytes: number
  memTotalBytes: number
  platform: string
  cpuModel: string
  uptimeSec: number
  cpuHistory: number[]
}

interface CpuTicks {
  idle: number
  total: number
}

interface SystemSamplerOptions {
  readCpu?: () => CpuTicks
  readLoad?: () => number[]
  readPlatform?: () => string
  readMemory?: () => { total: number; free: number }
  readCpuCount?: () => number
  readCpuModel?: () => string
  readUptime?: () => number
}

interface HistoryPoint {
  at: number
  pct: number
}

const CPU_CACHE_MS = 1000
const CPU_HISTORY_WINDOW_MS = 60_000
const CPU_HISTORY_MAX = 12
const CPU_MODEL_MAX = 64

function readCpuTicks(): CpuTicks {
  let idle = 0
  let total = 0
  for (const cpu of os.cpus()) {
    const times = cpu.times
    idle += times.idle
    total += times.user + times.nice + times.sys + times.idle + times.irq
  }
  return { idle, total }
}

function roundLoad(value: number): number {
  return Math.round(value * 100) / 100
}

function normalizeLoad1(raw: unknown, platform: string): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
  if (platform === 'win32' && raw === 0) return null
  return roundLoad(raw)
}

export class SystemSampler {
  private last: CpuTicks
  private cachedAt = 0
  private cachedPct: number | null = null
  private readonly history: HistoryPoint[] = []
  private readonly readCpu: () => CpuTicks
  private readonly readLoad: () => number[]
  private readonly readPlatform: () => string
  private readonly readMemory: () => { total: number; free: number }
  private readonly readCpuCount: () => number
  private readonly readCpuModel: () => string
  private readonly readUptime: () => number

  constructor(options: SystemSamplerOptions = {}) {
    this.readCpu = options.readCpu ?? readCpuTicks
    this.readLoad = options.readLoad ?? (() => os.loadavg())
    this.readPlatform = options.readPlatform ?? (() => os.platform())
    this.readMemory = options.readMemory ?? (() => ({ total: os.totalmem(), free: os.freemem() }))
    this.readCpuCount = options.readCpuCount ?? (() => os.cpus().length)
    this.readCpuModel = options.readCpuModel ?? (() => os.cpus()[0]?.model ?? '')
    this.readUptime = options.readUptime ?? (() => os.uptime())
    this.last = this.readCpu()
  }

  cpuPct(now: number = Date.now()): number | null {
    if (this.cachedAt !== 0 && now - this.cachedAt < CPU_CACHE_MS) return this.cachedPct
    const current = this.readCpu()
    const totalDelta = current.total - this.last.total
    const idleDelta = current.idle - this.last.idle
    this.last = current
    this.cachedAt = now
    if (!(totalDelta > 0)) {
      this.cachedPct = null
      return null
    }
    const busy = Math.max(0, totalDelta - Math.max(0, idleDelta))
    const pct = Math.round((busy / totalDelta) * 100)
    this.cachedPct = Math.max(0, Math.min(100, pct))
    return this.cachedPct
  }

  snapshot(now: number = Date.now()): SystemSnapshot {
    const memory = this.readMemory()
    const total = memory.total
    const free = Math.max(0, memory.free)
    const used = Math.max(0, total - free)
    const platform = this.readPlatform()
    const loads = this.readLoad()
    const cpuPct = this.cpuPct(now)
    this.recordCpuHistory(now, cpuPct)
    const rawModel = this.readCpuModel()
    return {
      cpuPct,
      cpuCount: this.readCpuCount(),
      load1: normalizeLoad1(loads[0], platform),
      load5: normalizeLoad1(loads[1], platform),
      load15: normalizeLoad1(loads[2], platform),
      memUsedPct: total > 0 ? Math.max(0, Math.min(100, Math.round((used / total) * 100))) : 0,
      memUsedBytes: used,
      memFreeBytes: free,
      memTotalBytes: total,
      platform,
      cpuModel: typeof rawModel === 'string' ? rawModel.slice(0, CPU_MODEL_MAX) : '',
      uptimeSec: Math.round(this.readUptime()),
      cpuHistory: this.historyValues(),
    }
  }

  private recordCpuHistory(now: number, pct: number | null): void {
    if (pct === null) return
    const cutoff = now - CPU_HISTORY_WINDOW_MS
    while (this.history.length > 0 && this.history[0].at < cutoff) this.history.shift()
    const last = this.history[this.history.length - 1]
    if (last !== undefined && now - last.at < CPU_CACHE_MS) {
      last.pct = pct
      return
    }
    this.history.push({ at: now, pct })
    while (this.history.length > CPU_HISTORY_MAX) this.history.shift()
  }

  private historyValues(): number[] {
    return this.history.map((point) => point.pct)
  }
}
