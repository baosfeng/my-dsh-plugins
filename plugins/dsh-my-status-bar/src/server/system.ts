/**
 * dsh-my-status-bar — system sampler (CPU ticks delta / memory / load).
 *
 * Request-driven only: no background timers. CPU delta baseline is taken at
 * apply; results are cached for 1s. Windows loadavg() returns 0 -> null.
 */
import os from 'node:os'

export interface SystemSnapshot {
  cpuPct: number | null
  cpuCount: number
  load1: number | null
  memUsedPct: number
  memUsedBytes: number
  memTotalBytes: number
  platform: string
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
}

const CPU_CACHE_MS = 1000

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
  private readonly readCpu: () => CpuTicks
  private readonly readLoad: () => number[]
  private readonly readPlatform: () => string
  private readonly readMemory: () => { total: number; free: number }
  private readonly readCpuCount: () => number

  constructor(options: SystemSamplerOptions = {}) {
    this.readCpu = options.readCpu ?? readCpuTicks
    this.readLoad = options.readLoad ?? (() => os.loadavg())
    this.readPlatform = options.readPlatform ?? (() => os.platform())
    this.readMemory = options.readMemory ?? (() => ({ total: os.totalmem(), free: os.freemem() }))
    this.readCpuCount = options.readCpuCount ?? (() => os.cpus().length)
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
    const used = Math.max(0, total - memory.free)
    const platform = this.readPlatform()
    const load1 = normalizeLoad1(this.readLoad()[0], platform)
    return {
      cpuPct: this.cpuPct(now),
      cpuCount: this.readCpuCount(),
      load1,
      memUsedPct: total > 0 ? Math.max(0, Math.min(100, Math.round((used / total) * 100))) : 0,
      memUsedBytes: used,
      memTotalBytes: total,
      platform,
    }
  }
}
