import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { configWriteStats } from '../lib/server/config.js'
import { API_PREFIX, createApiHandler } from '../lib/server/http.js'
import { makeRequest, makeResponse, makeServerContext, makeTempDir, removeTempDir } from './lib/harness.mjs'

const dirs = []
afterAll(() => {
  delete process.env.DSH_HOME
  for (const dir of dirs) removeTempDir(dir)
})

const systemStub = {
  snapshot: () => ({
    cpuPct: 12,
    cpuCount: 8,
    load1: 1.8,
    memUsedPct: 41,
    memUsedBytes: 4200000000,
    memTotalBytes: 10000000000,
    platform: 'darwin',
  }),
}
const gitStub = {
  collect: async () => ({ git: null, gitState: 'no-cwd' }),
}
const resourceStub = {
  sample: async () => ({ disk: null, battery: null, network: null }),
}

async function call(handler, method, url, body) {
  const response = makeResponse()
  await handler(makeRequest(method, url, body), response)
  return response
}

describe('config write amplification / no background writes', () => {
  test('N POSTs write one payload each (<=1.6x) and nothing lands during an idle window', async () => {
    const home = makeTempDir('dsh-sb-resource-')
    dirs.push(home)
    process.env.DSH_HOME = home
    const { ctx } = makeServerContext({ headers: { s1: { id: 's1', createdAt: 1, cwd: null } } })
    const handler = createApiHandler({ ctx, system: systemStub, git: gitStub, resources: resourceStub })
    const before = configWriteStats()
    const n = 8
    for (let i = 0; i < n; i += 1) {
      const res = await call(
        handler,
        'POST',
        API_PREFIX + '/config',
        JSON.stringify({ config: { mode: 'compact', pollMs: 10000 } }),
      )
      expect(res.status).toBe(200)
    }
    const afterPost = configWriteStats()
    const file = join(home, 'my-status-bar', 'config.json')
    const payloadBytes = statSync(file).size
    const deltaWrites = afterPost.writes - before.writes
    const deltaBytes = afterPost.bytesWritten - before.bytesWritten
    expect(deltaWrites).toBe(n)
    expect(deltaBytes).toBe(payloadBytes * n)
    expect(deltaBytes).toBeLessThanOrEqual(payloadBytes * n * 1.6)
    expect(readFileSync(file, 'utf8')).toContain('"mode": "compact"')
    expect(readdirSync(join(home, 'my-status-bar'))).toEqual(['config.json'])

    // 快照 / 配置读取不落盘，静默窗口内也无后台定时器写入
    expect((await call(handler, 'GET', API_PREFIX + '/snapshot?sessionId=s1')).status).toBe(200)
    expect((await call(handler, 'GET', API_PREFIX + '/config')).status).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 30)) // sleep-ok: 观察静默窗口内无后台配置写入
    const afterIdle = configWriteStats()
    expect(afterIdle.writes).toBe(afterPost.writes)
    expect(afterIdle.bytesWritten).toBe(afterPost.bytesWritten)
  })
})
