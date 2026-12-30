import { describe, expect, test } from 'vitest'
import { SystemSampler } from '../lib/server/system.js'

describe('system sampler', () => {
  test('CPU ticks delta is cached for 1s and null when there is no delta', () => {
    let ticks = { idle: 500, total: 1000 }
    const sampler = new SystemSampler({
      readCpu: () => ticks,
      readLoad: () => [1.8],
      readPlatform: () => 'darwin',
      readMemory: () => ({ total: 1000, free: 250 }),
      readCpuCount: () => 8,
    })
    expect(sampler.cpuPct(10000)).toBeNull()
    ticks = { idle: 600, total: 1200 }
    expect(sampler.cpuPct(10500)).toBeNull()
    expect(sampler.cpuPct(11000)).toBe(50)
    ticks = { idle: 650, total: 1400 }
    expect(sampler.cpuPct(11500)).toBe(50)
    expect(sampler.cpuPct(12000)).toBe(75)
  })

  test('snapshot aggregates cpu, memory, platform, load and cpu count', () => {
    let first = true
    const sampler = new SystemSampler({
      readCpu: () => {
        if (first) {
          first = false
          return { idle: 0, total: 0 }
        }
        return { idle: 50, total: 200 }
      },
      readLoad: () => [1.834, 1.5, 1.2],
      readPlatform: () => 'darwin',
      readMemory: () => ({ total: 1000, free: 250 }),
      readCpuCount: () => 8,
      readCpuModel: () => 'Test CPU',
      readUptime: () => 3661,
    })
    expect(sampler.snapshot(5000)).toEqual({
      cpuPct: 75,
      cpuCount: 8,
      load1: 1.83,
      load5: 1.5,
      load15: 1.2,
      memUsedPct: 75,
      memUsedBytes: 750,
      memFreeBytes: 250,
      memTotalBytes: 1000,
      platform: 'darwin',
      cpuModel: 'Test CPU',
      uptimeSec: 3661,
      cpuHistory: [75],
    })
  })

  test('cpuHistory records snapshot-time samples only, capped at 12 points and 60s window', () => {
    const busyValues = [10, 20, 30, 40, 50, 60, 70, 80, 90, 20, 25, 35, 45, 55]
    let calls = 0
    let total = 0
    let idle = 0
    const sampler = new SystemSampler({
      readCpu: () => {
        if (calls === 0) {
          calls += 1
          return { idle: 0, total: 0 }
        }
        const busy = busyValues[calls - 1]
        calls += 1
        total += 100
        idle += 100 - busy
        return { idle, total }
      },
      readLoad: () => [0, 0, 0],
      readPlatform: () => 'linux',
      readMemory: () => ({ total: 1000, free: 500 }),
      readCpuCount: () => 4,
      readCpuModel: () => 'x'.repeat(100),
      readUptime: () => 10,
    })
    for (let i = 0; i < 14; i += 1) {
      const at = 10_000 + i * 5000
      const first = sampler.snapshot(at)
      if (i === 0) expect(first.cpuHistory).toEqual([10])
    }
    const latest = sampler.snapshot(10_000 + 13 * 5000)
    expect(latest.cpuHistory).toHaveLength(12)
    expect(latest.cpuHistory).toEqual([30, 40, 50, 60, 70, 80, 90, 20, 25, 35, 45, 55])
    expect(latest.cpuModel).toBe('x'.repeat(64))
    expect(sampler.cpuPct(10_000 + 13 * 5000 + 500)).toBe(55)
  })

  test('load1 handles Windows zero, non-Windows zero, non-finite and other platforms', () => {
    const base = {
      readCpu: () => ({ idle: 0, total: 0 }),
      readMemory: () => ({ total: 0, free: 0 }),
      readCpuCount: () => 2,
    }
    const make = (platform, load) =>
      new SystemSampler({ ...base, readPlatform: () => platform, readLoad: () => load }).snapshot(1000)
    expect(make('win32', [0]).load1).toBeNull()
    expect(make('win32', [1.26]).load1).toBe(1.26)
    expect(make('linux', [0]).load1).toBe(0)
    expect(make('darwin', [Number.NaN]).load1).toBeNull()
    expect(make('freebsd', [2.5]).load1).toBe(2.5)
    const empty = make('linux', [0])
    expect(empty.memUsedPct).toBe(0)
    expect(empty.memUsedBytes).toBe(0)
  })

  test('default constructor reads the real host values', () => {
    const snapshot = new SystemSampler().snapshot()
    expect(typeof snapshot.platform).toBe('string')
    expect(snapshot.cpuCount).toBeGreaterThanOrEqual(0)
    expect(snapshot.memTotalBytes).toBeGreaterThan(0)
    expect(snapshot.memUsedPct).toBeGreaterThanOrEqual(0)
    expect(snapshot.memUsedPct).toBeLessThanOrEqual(100)
    expect(typeof snapshot.cpuModel).toBe('string')
    expect(typeof snapshot.uptimeSec).toBe('number')
    expect(Array.isArray(snapshot.cpuHistory)).toBe(true)
    expect(snapshot.memFreeBytes).toBeGreaterThanOrEqual(0)
  })
})
