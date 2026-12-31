/**
 * dsh-my-status-bar — resource sampler (disk / battery / network).
 *
 * Request-driven only: no background timers. Probes are injected for tests;
 * real probes shell out on macOS/Linux and degrade to null (UI shows —) on
 * unsupported platforms or failures. Disk and battery results are cached
 * briefly; network keeps the previous counters to compute rates.
 */
import { execFile } from 'node:child_process'
import { readFile, statfs } from 'node:fs/promises'
import os from 'node:os'

export interface DiskSnapshot {
  usedPct: number
  usedBytes: number
  freeBytes: number
  totalBytes: number
  mount: string
}

export type BatteryState = 'charging' | 'discharging' | 'full' | 'ac' | 'unknown'

export interface BatterySnapshot {
  pct: number
  state: BatteryState
  remainingMin: number | null
  source: string
}

export interface NetworkSnapshot {
  iface: string
  rxBytes: number
  txBytes: number
  rxRateBps: number | null
  txRateBps: number | null
}

export interface ResourceSnapshot {
  disk: DiskSnapshot | null
  battery: BatterySnapshot | null
  network: NetworkSnapshot | null
}

interface RawDisk {
  bsize: number
  blocks: number
  bfree: number
  bavail: number
}

interface RawNetCounters {
  iface: string
  rxBytes: number
  txBytes: number
}

interface ResourceSamplerOptions {
  readDisk?: (path: string) => Promise<RawDisk | null>
  readMount?: (path: string) => Promise<string | null>
  readBattery?: () => Promise<BatterySnapshot | null>
  readNetwork?: () => Promise<RawNetCounters | null>
  platform?: () => string
}

const DISK_CACHE_MS = 5000
const BATTERY_CACHE_MS = 10000
const PROBE_TIMEOUT_MS = 800

function run(command: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof execFile !== 'function') {
      resolve(null)
      return
    }
    execFile(
      command,
      args,
      { timeout: PROBE_TIMEOUT_MS, maxBuffer: 1024 * 1024, windowsHide: true },
      (error, stdout) => {
        resolve(error ? null : String(stdout))
      },
    )
  })
}

/** Parse `pmset -g batt` output (macOS). */
export function parsePmsetBattery(text: string): BatterySnapshot | null {
  const pctMatch = /(\d+)%/.exec(text)
  if (pctMatch === null) return null
  const pct = Math.max(0, Math.min(100, Number.parseInt(pctMatch[1], 10)))
  const sourceMatch = /Now drawing from\s+'([^']+)'/.exec(text)
  const source = sourceMatch === null ? '—' : sourceMatch[1]
  const lower = text.toLowerCase()
  let state: BatteryState = 'unknown'
  if (lower.includes('discharging')) state = 'discharging'
  else if (lower.includes('charged')) state = 'full'
  else if (lower.includes('not charging')) state = 'ac'
  else if (lower.includes('charging')) state = 'charging'
  else if (lower.includes('ac power')) state = 'ac'
  const remaining = /(\d+):(\d+)\s+remaining/.exec(text)
  const remainingMin =
    remaining === null ? null : Number.parseInt(remaining[1], 10) * 60 + Number.parseInt(remaining[2], 10)
  return { pct, state, remainingMin, source }
}

/** Parse macOS `netstat -ibn`: prefer en0, else the first en* `<Link#` row. */
export function parseNetstatMac(text: string): RawNetCounters | null {
  let fallback: RawNetCounters | null = null
  for (const line of text.split(/\r?\n/)) {
    const match = /^(en\d+)\s+.*<Link#\d+>/.exec(line.trim())
    if (match === null) continue
    const after = line.slice(match[0].length).trim().split(/\s+/)
    if (after.length < 6) continue
    const nums = after.map((value) => Number(value)).filter((value) => Number.isFinite(value))
    if (nums.length < 6) continue
    const counters: RawNetCounters = { iface: match[1], rxBytes: nums[2], txBytes: nums[5] }
    if (match[1] === 'en0') return counters
    if (fallback === null) fallback = counters
  }
  return fallback
}

/** Parse Linux /proc/net/dev: first non-lo interface. */
export function parseProcNetDev(text: string): RawNetCounters | null {
  for (const line of text.split(/\r?\n/)) {
    const index = line.indexOf(':')
    if (index < 0) continue
    const iface = line.slice(0, index).trim()
    if (iface === '' || iface === 'lo') continue
    const fields = line
      .slice(index + 1)
      .trim()
      .split(/\s+/)
    if (fields.length < 9) continue
    const rxBytes = Number(fields[0])
    const txBytes = Number(fields[8])
    if (!Number.isFinite(rxBytes) || !Number.isFinite(txBytes)) continue
    return { iface, rxBytes, txBytes }
  }
  return null
}

async function defaultReadDisk(path: string): Promise<RawDisk | null> {
  try {
    const stats = await statfs(path)
    if (!(stats.blocks > 0) || !(stats.bsize > 0)) return null
    return { bsize: stats.bsize, blocks: stats.blocks, bfree: stats.bfree, bavail: stats.bavail }
  } catch {
    return null
  }
}

/** Parse `df -Pk` output: the last field of the last line is the mount point. */
export function parseDfMount(text: string): string | null {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (lines.length < 2) return null
  const fields = lines[lines.length - 1].trim().split(/\s+/)
  return fields.length >= 6 ? fields[fields.length - 1] : null
}

async function defaultReadMount(path: string): Promise<string | null> {
  const out = await run('df', ['-Pk', path])
  return out === null ? null : parseDfMount(out)
}

export async function readLinuxBattery(base = '/sys/class/power_supply/BAT0'): Promise<BatterySnapshot | null> {
  try {
    const [capacity, status] = await Promise.all([
      readFile(base + '/capacity', 'utf8'),
      readFile(base + '/status', 'utf8'),
    ])
    const pct = Math.max(0, Math.min(100, Number.parseInt(capacity.trim(), 10)))
    if (!Number.isFinite(pct)) return null
    const raw = status.trim().toLowerCase()
    let state: BatteryState = 'unknown'
    if (raw === 'charging') state = 'charging'
    else if (raw === 'discharging') state = 'discharging'
    else if (raw === 'full') state = 'full'
    else if (raw === 'not charging') state = 'ac'
    return { pct, state, remainingMin: null, source: state === 'discharging' ? 'Battery' : 'AC Power' }
  } catch {
    return null
  }
}

async function defaultReadBattery(platform: string): Promise<BatterySnapshot | null> {
  if (platform === 'darwin') {
    const out = await run('pmset', ['-g', 'batt'])
    return out === null ? null : parsePmsetBattery(out)
  }
  if (platform === 'linux') return readLinuxBattery()
  return null
}

async function defaultReadNetwork(platform: string): Promise<RawNetCounters | null> {
  if (platform === 'darwin') {
    const out = await run('netstat', ['-ibn'])
    return out === null ? null : parseNetstatMac(out)
  }
  if (platform === 'linux') {
    try {
      return parseProcNetDev(await readFile('/proc/net/dev', 'utf8'))
    } catch {
      return null
    }
  }
  return null
}

export class ResourceSampler {
  private diskCache: { path: string; at: number; value: DiskSnapshot | null } | null = null
  private batteryCache: { at: number; value: BatterySnapshot | null } | null = null
  private netPrev: { at: number; rxBytes: number; txBytes: number } | null = null
  private readonly readDisk: (path: string) => Promise<RawDisk | null>
  private readonly readMount: (path: string) => Promise<string | null>
  private readonly readBattery: () => Promise<BatterySnapshot | null>
  private readonly readNetwork: () => Promise<RawNetCounters | null>

  constructor(options: ResourceSamplerOptions = {}) {
    const platform = options.platform ?? (() => os.platform())
    const resolvedPlatform = platform()
    this.readDisk = options.readDisk ?? defaultReadDisk
    this.readMount =
      options.readMount ??
      ((path) =>
        resolvedPlatform === 'darwin' || resolvedPlatform === 'linux' ? defaultReadMount(path) : Promise.resolve(null))
    this.readBattery = options.readBattery ?? (() => defaultReadBattery(resolvedPlatform))
    this.readNetwork = options.readNetwork ?? (() => defaultReadNetwork(resolvedPlatform))
  }

  async sample(now: number, path: string): Promise<ResourceSnapshot> {
    const [disk, battery, network] = await Promise.all([
      this.diskSnapshot(now, path),
      this.batterySnapshot(now),
      this.networkSnapshot(now),
    ])
    return { disk, battery, network }
  }

  private async diskSnapshot(now: number, path: string): Promise<DiskSnapshot | null> {
    const target = path === '' ? os.homedir() : path
    if (this.diskCache !== null && this.diskCache.path === target && now - this.diskCache.at < DISK_CACHE_MS) {
      if (now >= this.diskCache.at) return this.diskCache.value
    }
    const raw = await this.readDisk(target)
    let value: DiskSnapshot | null = null
    if (raw !== null) {
      const totalBytes = raw.bsize * raw.blocks
      const freeBytes = Math.max(0, raw.bsize * raw.bavail)
      const usedBytes = Math.max(0, (raw.blocks - raw.bfree) * raw.bsize)
      const denom = usedBytes + freeBytes
      const usedPct = denom > 0 ? Math.round((usedBytes / denom) * 100) : 0
      const mount = (await this.readMount(target)) ?? target
      value = { usedPct: Math.max(0, Math.min(100, usedPct)), usedBytes, freeBytes, totalBytes, mount }
    }
    this.diskCache = { path: target, at: now, value }
    return value
  }

  private async batterySnapshot(now: number): Promise<BatterySnapshot | null> {
    if (this.batteryCache !== null && now >= this.batteryCache.at && now - this.batteryCache.at < BATTERY_CACHE_MS) {
      return this.batteryCache.value
    }
    const value = await this.readBattery()
    this.batteryCache = { at: now, value }
    return value
  }

  private async networkSnapshot(now: number): Promise<NetworkSnapshot | null> {
    const raw = await this.readNetwork()
    if (raw === null) {
      this.netPrev = null
      return null
    }
    let rxRateBps: number | null = null
    let txRateBps: number | null = null
    if (this.netPrev !== null && now > this.netPrev.at) {
      const elapsedSec = (now - this.netPrev.at) / 1000
      const rxDelta = raw.rxBytes - this.netPrev.rxBytes
      const txDelta = raw.txBytes - this.netPrev.txBytes
      if (rxDelta >= 0 && txDelta >= 0) {
        rxRateBps = Math.round(rxDelta / elapsedSec)
        txRateBps = Math.round(txDelta / elapsedSec)
      }
    }
    this.netPrev = { at: now, rxBytes: raw.rxBytes, txBytes: raw.txBytes }
    return { iface: raw.iface, rxBytes: raw.rxBytes, txBytes: raw.txBytes, rxRateBps, txRateBps }
  }
}
