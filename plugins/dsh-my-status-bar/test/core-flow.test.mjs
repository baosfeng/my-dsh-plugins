import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { apply, inject, name } from '../lib/index.js'

function makeRequest(method, url, body) {
  const chunks = body === undefined ? [] : [body]
  return {
    method,
    url,
    headers: {},
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk
    },
  }
}

function makeResponse() {
  let status = 0
  let payload = ''
  return {
    writeHead(code) {
      status = code
    },
    end(chunk) {
      payload += chunk ?? ''
    },
    get status() {
      return status
    },
    get payload() {
      return payload
    },
    json() {
      return JSON.parse(payload)
    },
  }
}

function makeServerContext(sessionId, header) {
  const routes = []
  const webServer = {
    register(route) {
      routes.push(route)
      return () => {}
    },
  }
  const ctx = {
    webServer,
    sessions: { get: (id) => (id === sessionId ? { header } : undefined) },
    get: () => undefined,
    effect: (fn) => {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
  }
  return { ctx, routes }
}

function loadClientBundle() {
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  let factory
  const fakeWindow = {
    __ModuleLoader__: {
      load(mod) {
        factory = mod.factory
      },
    },
  }
  new Function('window', source)(fakeWindow)
  const reactStub = {
    createElement: () => null,
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
  }
  const reactDomStub = { createPortal: (node) => node }
  return factory((spec) => (spec === 'react' ? reactStub : spec === 'react-dom' ? reactDomStub : {}))
}

describe('dsh-my-status-bar core flow', () => {
  let tempRoot
  let repoDir
  let homeDir

  beforeAll(() => {
    tempRoot = mkdtempSync(join(tmpdir(), 'dsh-my-status-bar-test-'))
    repoDir = join(tempRoot, 'repo')
    homeDir = join(tempRoot, 'home')
    mkdirSync(repoDir, { recursive: true })
    mkdirSync(homeDir, { recursive: true })
    writeFileSync(join(repoDir, 'README.md'), '# fixture\n', 'utf8')
    execFileSync('git', ['init'], { cwd: repoDir, stdio: 'ignore' })
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repoDir })
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoDir })
    execFileSync('git', ['add', 'README.md'], { cwd: repoDir })
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' })
    writeFileSync(join(repoDir, 'README.md'), '# fixture changed\n', 'utf8')
    writeFileSync(join(repoDir, 'notes.md'), 'draft\n', 'utf8')
  })

  afterAll(() => {
    delete process.env.DSH_HOME
    rmSync(tempRoot, { recursive: true, force: true })
  })

  it('serves snapshot/config routes and registers dock + settings slots', async () => {
    process.env.DSH_HOME = homeDir
    expect(name).toBe('dsh-my-status-bar')
    expect(inject).toEqual(['webServer', 'sessions'])

    const sessionId = 'sess-core-1'
    const createdAt = 1700000000000
    const { ctx, routes } = makeServerContext(sessionId, { id: sessionId, createdAt, cwd: repoDir })
    apply(ctx)
    const route = routes.find((entry) => entry.path === '/my-status-bar/api')
    expect(route).toBeDefined()
    expect(route.auth).toBe('required')

    const snapshotRes = makeResponse()
    await route.handler(makeRequest('GET', '/my-status-bar/api/snapshot?sessionId=' + sessionId), snapshotRes)
    expect(snapshotRes.status).toBe(200)
    const snapshot = snapshotRes.json()
    expect(snapshot.ok).toBe(true)
    expect(snapshot.value.session).toEqual({ id: sessionId, createdAt, cwd: repoDir })
    expect(snapshot.value.gitState).toBe('ok')
    expect(snapshot.value.git).not.toBeNull()
    expect(typeof snapshot.value.git.branch).toBe('string')
    expect(snapshot.value.git.counts.untracked).toBe(1)
    expect(snapshot.value.git.counts.modified).toBe(1)
    expect(snapshot.value.system.cpuCount).toBeGreaterThan(0)
    expect(snapshot.value.system.cpuModel).toEqual(expect.any(String))
    expect(Array.isArray(snapshot.value.system.cpuHistory)).toBe(true)
    expect(snapshot.value.git.upstream).toBeNull()
    expect(snapshot.value).toHaveProperty('disk')
    expect(snapshot.value).toHaveProperty('battery')
    expect(snapshot.value).toHaveProperty('network')
    expect(snapshot.value.git.lastCommit).toEqual({
      hash: expect.any(String),
      time: expect.any(Number),
      subject: 'init',
    })
    expect(Buffer.byteLength(snapshotRes.payload, 'utf8')).toBeLessThan(2048)

    const invalidRes = makeResponse()
    await route.handler(makeRequest('GET', '/my-status-bar/api/snapshot?sessionId=bad%20id'), invalidRes)
    expect(invalidRes.status).toBe(400)

    const configGet = makeResponse()
    await route.handler(makeRequest('GET', '/my-status-bar/api/config'), configGet)
    expect(configGet.status).toBe(200)
    expect(configGet.json().value.mode).toBe('full')
    expect(configGet.json().value.items).toHaveLength(9)

    const configPost = makeResponse()
    const patch = {
      config: {
        mode: 'compact',
        pollMs: 10000,
        items: [
          { id: 'cpu', enabled: true },
          { id: 'git', enabled: false },
        ],
      },
    }
    await route.handler(makeRequest('POST', '/my-status-bar/api/config', JSON.stringify(patch)), configPost)
    expect(configPost.status).toBe(200)
    const saved = configPost.json().value
    expect(saved.mode).toBe('compact')
    expect(saved.pollMs).toBe(10000)
    expect(saved.items[0]).toEqual({ id: 'cpu', enabled: true })
    expect(saved.items[1]).toEqual({ id: 'git', enabled: false })
    expect(saved.items).toHaveLength(9)
    const file = join(homeDir, 'my-status-bar', 'config.json')
    expect(existsSync(file)).toBe(true)
    expect(JSON.parse(readFileSync(file, 'utf8')).mode).toBe('compact')

    const invalidPost = makeResponse()
    await route.handler(
      makeRequest('POST', '/my-status-bar/api/config', JSON.stringify({ config: { mode: 'nope' } })),
      invalidPost,
    )
    expect(invalidPost.status).toBe(400)
    expect(invalidPost.json().error.code).toBe('invalid-config')

    const appended = []
    globalThis.document = {
      createElement: () => ({ setAttribute() {}, textContent: '', parentNode: null }),
      head: { appendChild: (el) => appended.push(el) },
      addEventListener() {},
      removeEventListener() {},
      visibilityState: 'visible',
    }
    const registrations = []
    const slots = {
      inject: (slotName, callback) => {
        callback()
        return () => {}
      },
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    }
    const clientCtx = {
      get: (service) => (service === 'slots' ? slots : undefined),
      effect: (fn) => {
        const dispose = fn()
        return () => {
          if (typeof dispose === 'function') dispose()
        }
      },
      inject: (deps, callback) => callback(clientCtx),
    }
    const clientExports = loadClientBundle()
    clientExports.apply(clientCtx)
    const dock = registrations.find((entry) => entry.options.name === 'conversation.composer.dock')
    const settings = registrations.find((entry) => entry.options.name === 'settings.section')
    expect(dock.options.id).toBe('my-status-bar')
    expect(dock.options.order).toBe(2)
    expect(settings.options.id).toBe('my-status-bar')
    expect(settings.options.order).toBe(93)
    expect(settings.options.label()).toBe('状态栏')
    expect(appended).toHaveLength(1)
    expect(appended[0].textContent).toContain('[data-dsh-status-bar] .pill')
    expect(appended[0].textContent).toContain('.stat-pill[data-mode="compact"]')
    const clientSource = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    expect(clientSource).toContain('stat-pills')
    expect(clientSource).toContain('刷新失败 · 重试中')
    expect(clientSource).toContain('刷新失败 · 未保留数据')
    expect(clientSource).not.toContain('离线 · 重连中')
    expect(clientSource).not.toContain('自定义显示')
    expect(clientSource).not.toContain('settingsNavigation')
    delete globalThis.document
  })
})
