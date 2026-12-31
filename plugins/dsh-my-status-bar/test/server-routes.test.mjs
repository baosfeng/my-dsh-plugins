import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { GitCollector } from '../lib/server/git.js'
import { API_PREFIX, createApiHandler } from '../lib/server/http.js'
import { apply } from '../lib/index.js'
import { makeRequest, makeResponse, makeServerContext, makeTempDir, removeTempDir } from './lib/harness.mjs'

const dirs = []
function tempHome() {
  const dir = makeTempDir('dsh-sb-routes-')
  dirs.push(dir)
  process.env.DSH_HOME = dir
  return dir
}

afterAll(() => {
  delete process.env.DSH_HOME
  for (const dir of dirs) removeTempDir(dir)
})

const systemStub = {
  snapshot: () => ({
    cpuPct: 12,
    cpuCount: 8,
    load1: 1.8,
    load5: 1.5,
    load15: 1.2,
    memUsedPct: 41,
    memUsedBytes: 4200000000,
    memFreeBytes: 5800000000,
    memTotalBytes: 10000000000,
    platform: 'darwin',
    cpuModel: 'C'.repeat(64),
    uptimeSec: 3661,
    cpuHistory: [12, 15, 18, 20, 22, 25, 30, 28, 24, 20, 18, 12],
  }),
}

const gitSnapshot = {
  root: '/work/repo',
  repo: 'repo',
  branch: 'main',
  detached: false,
  ahead: 1,
  behind: 0,
  counts: { modified: 1, added: 0, deleted: 0, untracked: 1, staged: 1, unstaged: 0, total: 2 },
  files: [
    { path: 'README.md', status: 'M' },
    { path: 'notes.md', status: 'U' },
  ],
}

const gitStub = { collect: async () => ({ git: gitSnapshot, gitState: 'ok' }) }
const resourceStub = { sample: async () => ({ disk: null, battery: null, network: null }) }

function handlerFor({
  headers = { s1: { id: 's1', createdAt: 123, cwd: '/work/repo' } },
  get,
  system = systemStub,
  git = gitStub,
  resources = resourceStub,
} = {}) {
  const { ctx } = makeServerContext({ headers, get })
  return createApiHandler({ ctx, system, git, resources })
}

async function call(handler, method, url, body) {
  const response = makeResponse()
  await handler(makeRequest(method, url, body), response)
  return response
}

describe('my-status-bar API routes', () => {
  test('GET snapshot returns 200 snapshot and JSON content type', async () => {
    const res = await call(handlerFor(), 'GET', API_PREFIX + '/snapshot?sessionId=s1')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('application/json')
    const body = res.json()
    expect(body.ok).toBe(true)
    expect(body.value.session).toEqual({ id: 's1', createdAt: 123, cwd: '/work/repo' })
    expect(body.value.system).toEqual(systemStub.snapshot())
    expect(body.value.git).toEqual(gitSnapshot)
    expect(body.value.gitState).toBe('ok')
    expect(body.value.disk).toBeNull()
    expect(body.value.battery).toBeNull()
    expect(body.value.network).toBeNull()
    expect(typeof body.value.sampledAt).toBe('number')
  })

  test('snapshot with worst-case clipped git fields stays below 2KB', async () => {
    const longRoot = '/x/' + 'a'.repeat(180)
    const longBranch = 'b'.repeat(80)
    const longPath = 'p'.repeat(180)
    const statusOut = [
      '# branch.head ' + longBranch,
      '# branch.upstream origin/' + 'u'.repeat(80),
      ...Array.from({ length: 8 }, (_, i) => '? ' + longPath + i),
    ].join('\n')
    const git = new GitCollector({
      exec: async (args) => {
        if (args.includes('rev-parse')) return longRoot + '\n'
        if (args.includes('log')) return 'abcdef1234567890\x001700000000\x00' + 's'.repeat(100) + '\n'
        return statusOut
      },
    })
    const handler = handlerFor({
      headers: { s1: { id: 's1', createdAt: 1700000000000, cwd: '/work/' + 'c'.repeat(70) } },
      git,
    })
    const res = await call(handler, 'GET', API_PREFIX + '/snapshot?sessionId=s1')
    expect(res.status).toBe(200)
    expect(Buffer.byteLength(res.payload, 'utf8')).toBeLessThan(2048)
  })

  test('invalid sessionId is 400, missing session is 404', async () => {
    const handler = handlerFor()
    const missing = await call(handler, 'GET', API_PREFIX + '/snapshot')
    expect(missing.status).toBe(400)
    expect(missing.json().error.code).toBe('invalid-session-id')
    const bad = await call(handler, 'GET', API_PREFIX + '/snapshot?sessionId=bad%20id')
    expect(bad.status).toBe(400)
    expect(bad.json().error.code).toBe('invalid-session-id')
    const notFound = await call(handler, 'GET', API_PREFIX + '/snapshot?sessionId=missing')
    expect(notFound.status).toBe(404)
    expect(notFound.json().error.code).toBe('session-not-found')
  })

  test('unknown path and unsupported methods return 404 JSON', async () => {
    const handler = handlerFor()
    for (const [method, path] of [
      ['GET', API_PREFIX + '/nope'],
      ['DELETE', API_PREFIX + '/snapshot?sessionId=s1'],
      ['PUT', API_PREFIX + '/config'],
    ]) {
      const res = await call(handler, method, path)
      expect(res.status).toBe(404)
      expect(res.json()).toEqual({
        ok: false,
        error: { code: 'not-found', message: 'unknown my-status-bar API route' },
      })
    }
  })

  test('internal exceptions return 500 with message', async () => {
    const handler = handlerFor({
      git: {
        async collect() {
          throw new Error('boom')
        },
      },
    })
    const res = await call(handler, 'GET', API_PREFIX + '/snapshot?sessionId=s1')
    expect(res.status).toBe(500)
    expect(res.json().error).toEqual({ code: 'internal', message: 'boom' })
  })

  test('GET and POST config round-trip, trailing slash accepted, invalid bodies rejected', async () => {
    const home = tempHome()
    const handler = handlerFor()
    const initial = await call(handler, 'GET', API_PREFIX + '/config/')
    expect(initial.status).toBe(200)
    expect(initial.json().value.mode).toBe('full')

    const saved = await call(
      handler,
      'POST',
      API_PREFIX + '/config',
      JSON.stringify({ config: { mode: 'compact', pollMs: 10000, items: [{ id: 'cpu', enabled: true }] } }),
    )
    expect(saved.status).toBe(200)
    expect(saved.json().value.mode).toBe('compact')
    expect(saved.json().value.pollMs).toBe(10000)
    const file = join(home, 'my-status-bar', 'config.json')
    expect(JSON.parse(readFileSync(file, 'utf8')).mode).toBe('compact')

    const badJson = await call(handler, 'POST', API_PREFIX + '/config', '{bad')
    expect(badJson.status).toBe(400)
    expect(badJson.json().error.code).toBe('invalid-body')
    const badShape = await call(handler, 'POST', API_PREFIX + '/config', JSON.stringify({ config: 5 }))
    expect(badShape.status).toBe(400)
    expect(badShape.json().error.code).toBe('invalid-config')
    const badMode = await call(handler, 'POST', API_PREFIX + '/config', JSON.stringify({ config: { mode: 'wide' } }))
    expect(badMode.status).toBe(400)
    expect(badMode.json().error.code).toBe('invalid-config')
  })

  test('config write failure returns 500 config-write-failed', async () => {
    const home = tempHome()
    mkdirSync(join(home, 'my-status-bar', 'config.json'), { recursive: true })
    const res = await call(
      handlerFor(),
      'POST',
      API_PREFIX + '/config',
      JSON.stringify({ config: { mode: 'compact' } }),
    )
    expect(res.status).toBe(500)
    expect(res.json().error.code).toBe('config-write-failed')
  })

  test('apply registers nothing when webServer is missing', () => {
    expect(() => apply({ sessions: { get: () => undefined } })).not.toThrow()
  })
})
