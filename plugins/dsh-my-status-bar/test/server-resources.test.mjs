import { describe, expect, test } from 'vitest'
import {
  ResourceSampler,
  parseDfMount,
  parseNetstatMac,
  parsePmsetBattery,
  parseProcNetDev,
  readLinuxBattery,
} from '../lib/server/resources.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeTempDir, removeTempDir } from './lib/harness.mjs'

describe('resource parsers', () => {
  test('parsePmsetBattery covers discharging, AC attached, full and no battery', () => {
    const discharging = parsePmsetBattery(
      "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t63%; discharging; 2:15 remaining present: true\n",
    )
    expect(discharging).toEqual({ pct: 63, state: 'discharging', remainingMin: 135, source: 'Battery Power' })
    const ac = parsePmsetBattery(
      "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t80%; AC attached; not charging present: true\n",
    )
    expect(ac).toEqual({ pct: 80, state: 'ac', remainingMin: null, source: 'AC Power' })
    expect(
      parsePmsetBattery(
        "Now drawing from 'AC Power'\n -InternalBattery-0\t100%; charged; 0:00 remaining present: true\n",
      )?.state,
    ).toBe('full')
    expect(parsePmsetBattery("Now drawing from 'AC Power'")).toBeNull()
  })

  test('parseNetstatMac prefers en0 and falls back to the first en* Link row', () => {
    const text = [
      'Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll',
      'lo0        16384 <Link#1>                      20420413     0 30251228753 20420413     0 30251228753     0',
      'en1        1500  <Link#5>  aa:bb:cc:dd:ee:01     100   0     5000     200   0     6000     0',
      'en0        1500  <Link#4>  aa:bb:cc:dd:ee:02     1000  0   500000     2000  0   600000     0',
    ].join('\n')
    expect(parseNetstatMac(text)).toEqual({ iface: 'en0', rxBytes: 500000, txBytes: 600000 })
    expect(parseNetstatMac(text.replace(/en0/g, 'en9'))?.iface).toBe('en1')
    expect(parseNetstatMac('garbage')).toBeNull()
  })

  test('parseProcNetDev skips lo and reads rx/tx bytes', () => {
    const text = [
      'Inter-|   Receive                                                |  Transmit',
      ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
      '    lo: 100 1 0 0 0 0 0 0 200 1 0 0 0 0 0 0',
      '  eth0: 5000 10 0 0 0 0 0 0 6000 12 0 0 0 0 0 0',
    ].join('\n')
    expect(parseProcNetDev(text)).toEqual({ iface: 'eth0', rxBytes: 5000, txBytes: 6000 })
    expect(parseProcNetDev('    lo: 1 2 3 4 5 6 7 8 9')).toBeNull()
  })

  test('parseDfMount reads the mount point from df -Pk output', () => {
    const text = [
      'Filesystem   1024-blocks      Used Available Capacity iused      ifree %iused  Mounted on',
      '/dev/disk3s1   971350180 556577900 388016516    59% 2886020 3880165160    0%   /System/Volumes/Data',
    ].join('\n')
    expect(parseDfMount(text)).toBe('/System/Volumes/Data')
    expect(parseDfMount('')).toBeNull()
    expect(parseDfMount('only one line')).toBeNull()
  })

  test('readLinuxBattery maps sysfs capacity/status and degrades to null', async () => {
    const dir = makeTempDir('dsh-sb-battery-')
    try {
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'capacity'), '77\n', 'utf8')
      writeFileSync(join(dir, 'status'), 'Charging\n', 'utf8')
      expect(await readLinuxBattery(dir)).toEqual({
        pct: 77,
        state: 'charging',
        remainingMin: null,
        source: 'AC Power',
      })
      writeFileSync(join(dir, 'status'), 'Discharging\n', 'utf8')
      expect((await readLinuxBattery(dir))?.state).toBe('discharging')
      writeFileSync(join(dir, 'status'), 'Full\n', 'utf8')
      expect((await readLinuxBattery(dir))?.state).toBe('full')
      writeFileSync(join(dir, 'status'), 'Not charging\n', 'utf8')
      expect((await readLinuxBattery(dir))?.state).toBe('ac')
      expect(await readLinuxBattery(join(dir, 'missing'))).toBeNull()
    } finally {
      removeTempDir(dir)
    }
  })
})

describe('ResourceSampler', () => {
  test('disk uses injected statfs + mount, computes pct, caches per path', async () => {
    let calls = 0
    const sampler = new ResourceSampler({
      readDisk: async () => {
        calls += 1
        return { bsize: 4096, blocks: 1000, bfree: 400, bavail: 400 }
      },
      readMount: async () => '/mnt/data',
      readBattery: async () => null,
      readNetwork: async () => null,
      platform: () => 'darwin',
    })
    const first = await sampler.sample(1000, '/work')
    expect(first.disk).toEqual({
      usedPct: 60,
      usedBytes: 600 * 4096,
      freeBytes: 400 * 4096,
      totalBytes: 1000 * 4096,
      mount: '/mnt/data',
    })
    await sampler.sample(1500, '/work')
    expect(calls).toBe(1)
    await sampler.sample(7000, '/work')
    expect(calls).toBe(2)
    expect(first.battery).toBeNull()
    expect(first.network).toBeNull()
  })

  test('battery is cached briefly and null when the probe fails', async () => {
    let calls = 0
    const sampler = new ResourceSampler({
      readDisk: async () => null,
      readMount: async () => null,
      readBattery: async () => {
        calls += 1
        return { pct: 80, state: 'ac', remainingMin: null, source: 'AC Power' }
      },
      readNetwork: async () => null,
    })
    const a = await sampler.sample(1000, '/work')
    const b = await sampler.sample(3000, '/work')
    expect(a.battery).toEqual({ pct: 80, state: 'ac', remainingMin: null, source: 'AC Power' })
    expect(b.battery).toEqual(a.battery)
    expect(calls).toBe(1)
    await sampler.sample(12000, '/work')
    expect(calls).toBe(2)
  })

  test('network rates come from counter deltas; first sample and resets are null', async () => {
    const counters = [
      { iface: 'en0', rxBytes: 1000, txBytes: 2000 },
      { iface: 'en0', rxBytes: 3000, txBytes: 6000 },
      { iface: 'en0', rxBytes: 500, txBytes: 100 },
    ]
    let index = 0
    const sampler = new ResourceSampler({
      readDisk: async () => null,
      readMount: async () => null,
      readBattery: async () => null,
      readNetwork: async () => counters[Math.min(index++, counters.length - 1)],
    })
    const first = await sampler.sample(10000, '/work')
    expect(first.network).toEqual({ iface: 'en0', rxBytes: 1000, txBytes: 2000, rxRateBps: null, txRateBps: null })
    const second = await sampler.sample(12000, '/work')
    expect(second.network?.rxRateBps).toBe(1000)
    expect(second.network?.txRateBps).toBe(2000)
    const third = await sampler.sample(14000, '/work')
    expect(third.network?.rxRateBps).toBeNull()
    expect(third.network?.txRateBps).toBeNull()
  })

  test('default sampler degrades gracefully on the real host', async () => {
    const sampler = new ResourceSampler()
    const snapshot = await sampler.sample(Date.now(), process.cwd())
    expect(snapshot).toHaveProperty('disk')
    expect(snapshot).toHaveProperty('battery')
    expect(snapshot).toHaveProperty('network')
    expect(snapshot.disk === null || snapshot.disk.totalBytes > 0).toBe(true)
  })
})
