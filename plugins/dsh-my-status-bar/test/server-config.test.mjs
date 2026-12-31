import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import {
  ConfigValidationError,
  configWriteStats,
  mergeConfigPatch,
  readConfig,
  saveConfig,
} from '../lib/server/config.js'
import { makeTempDir, removeTempDir } from './lib/harness.mjs'

const dirs = []
function temp() {
  const dir = makeTempDir('dsh-sb-config-')
  dirs.push(dir)
  return dir
}

afterAll(() => {
  for (const dir of dirs) removeTempDir(dir)
})

describe('config normalize / merge / persistence', () => {
  test('missing or corrupt file degrades to defaults', async () => {
    const dir = temp()
    const missing = await readConfig(join(dir, 'missing.json'))
    expect(missing).toEqual({
      version: 1,
      mode: 'full',
      pollMs: 5000,
      keepLastWhileOffline: true,
      items: [
        { id: 'git', enabled: true },
        { id: 'cpu', enabled: true },
        { id: 'session', enabled: true },
        { id: 'memory', enabled: false },
        { id: 'clock', enabled: false },
        { id: 'connection', enabled: false },
        { id: 'disk', enabled: false },
        { id: 'battery', enabled: false },
        { id: 'network', enabled: false },
      ],
    })
    const corrupt = join(dir, 'corrupt.json')
    writeFileSync(corrupt, '{not json', 'utf8')
    expect(await readConfig(corrupt)).toEqual(missing)
  })

  test('normalize drops unknown/duplicate items, appends missing defaults, resets out-of-range fields', async () => {
    const dir = temp()
    const file = join(dir, 'config.json')
    writeFileSync(
      file,
      JSON.stringify({
        version: 99,
        mode: 'weird',
        pollMs: 12345,
        keepLastWhileOffline: 'yes',
        items: [
          { id: 'clock', enabled: true },
          { id: 'bogus', enabled: true },
          { id: 'clock', enabled: false },
          { id: 'cpu' },
        ],
      }),
      'utf8',
    )
    const config = await readConfig(file)
    expect(config.mode).toBe('full')
    expect(config.pollMs).toBe(5000)
    expect(config.keepLastWhileOffline).toBe(true)
    expect(config.items.map((item) => item.id)).toEqual([
      'clock',
      'cpu',
      'git',
      'session',
      'memory',
      'connection',
      'disk',
      'battery',
      'network',
    ])
    expect(config.items[0]).toEqual({ id: 'clock', enabled: true })
    expect(config.items[1]).toEqual({ id: 'cpu', enabled: true })
    const order = await readConfig(join(dir, 'missing.json'))
    expect(order.items.map((item) => item.id)).toEqual([
      'git',
      'cpu',
      'session',
      'memory',
      'clock',
      'connection',
      'disk',
      'battery',
      'network',
    ])
  })

  test('valid custom config fields and item order are preserved', async () => {
    const dir = temp()
    const file = join(dir, 'config.json')
    const items = [
      { id: 'connection', enabled: true },
      { id: 'memory', enabled: true },
      { id: 'git', enabled: false },
      { id: 'clock', enabled: true },
      { id: 'session', enabled: false },
      { id: 'cpu', enabled: true },
      { id: 'disk', enabled: true },
      { id: 'battery', enabled: false },
      { id: 'network', enabled: true },
    ]
    writeFileSync(
      file,
      JSON.stringify({ version: 1, mode: 'compact', pollMs: 30000, keepLastWhileOffline: false, items }),
      'utf8',
    )
    const config = await readConfig(file)
    expect(config).toEqual({ version: 1, mode: 'compact', pollMs: 30000, keepLastWhileOffline: false, items })
  })

  test('mergeConfigPatch validates and merges partial updates', () => {
    const base = {
      version: 1,
      mode: 'full',
      pollMs: 5000,
      keepLastWhileOffline: true,
      items: [
        { id: 'git', enabled: true },
        { id: 'cpu', enabled: true },
        { id: 'session', enabled: true },
        { id: 'memory', enabled: false },
        { id: 'clock', enabled: false },
        { id: 'connection', enabled: false },
      ],
    }
    expect(mergeConfigPatch(base, {})).toEqual(base)
    const next = mergeConfigPatch(base, {
      mode: 'compact',
      pollMs: 10000,
      keepLastWhileOffline: false,
      items: [
        { id: 'cpu' },
        { id: 'memory', enabled: true },
        { id: 'unknown', enabled: true },
        { id: 'cpu', enabled: false },
      ],
    })
    expect(next.mode).toBe('compact')
    expect(next.pollMs).toBe(10000)
    expect(next.keepLastWhileOffline).toBe(false)
    expect(next.items).toEqual([
      { id: 'cpu', enabled: true },
      { id: 'memory', enabled: true },
      { id: 'git', enabled: true },
      { id: 'session', enabled: true },
      { id: 'clock', enabled: false },
      { id: 'connection', enabled: false },
    ])
    expect(base.mode).toBe('full')
  })

  test('mergeConfigPatch rejects invalid patches with ConfigValidationError', () => {
    const base = {
      version: 1,
      mode: 'full',
      pollMs: 5000,
      keepLastWhileOffline: true,
      items: [{ id: 'git', enabled: true }],
    }
    const badPatches = [
      null,
      [],
      { version: 2 },
      { mode: 'wide' },
      { pollMs: 3000 },
      { keepLastWhileOffline: 'yes' },
      { items: 'nope' },
      { items: [null] },
      { items: [{ id: 5 }] },
      { items: [{ id: 'git', enabled: 'yes' }] },
    ]
    for (const patch of badPatches) {
      expect(() => mergeConfigPatch(base, patch)).toThrow(ConfigValidationError)
    }
  })

  test('saveConfig writes atomically with 0700 dir / 0600 file and no tmp leftover', async () => {
    const dir = temp()
    const file = join(dir, 'my-status-bar', 'config.json')
    const config = {
      version: 1,
      mode: 'compact',
      pollMs: 20000,
      keepLastWhileOffline: false,
      items: [{ id: 'git', enabled: false }],
    }
    await saveConfig(config, file)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(config)
    expect(readdirSync(join(dir, 'my-status-bar'))).toEqual(['config.json'])
    if (process.platform !== 'win32') {
      expect(statSync(join(dir, 'my-status-bar')).mode & 0o777).toBe(0o700)
      expect(statSync(file).mode & 0o777).toBe(0o600)
    }
  })

  test('saveConfig failure leaves no temporary file behind', async () => {
    const dir = temp()
    const target = join(dir, 'blocked', 'config.json')
    mkdirSync(target, { recursive: true })
    await expect(saveConfig(mergeConfigPatch(await readConfig(target), { mode: 'compact' }), target)).rejects.toThrow()
    expect(readdirSync(join(dir, 'blocked')).filter((name) => name.includes('.tmp-'))).toEqual([])
  })

  test('write stats count one write per save with payload-sized bytes', async () => {
    const dir = temp()
    const file = join(dir, 'config.json')
    const config = {
      version: 1,
      mode: 'full',
      pollMs: 5000,
      keepLastWhileOffline: true,
      items: [{ id: 'git', enabled: true }],
    }
    const before = configWriteStats()
    await saveConfig(config, file)
    await saveConfig(config, file)
    const after = configWriteStats()
    const payloadBytes = Buffer.byteLength(JSON.stringify(config, null, 2) + '\n', 'utf8')
    expect(after.writes - before.writes).toBe(2)
    expect(after.bytesWritten - before.bytesWritten).toBe(payloadBytes * 2)
  })
})
