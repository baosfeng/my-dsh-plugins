/**
 * Step definitions for dsh-my-status-bar Gherkin acceptance tests.
 *
 * 每个场景一个临时 DSH_HOME + 临时真实 git 仓库 + 假宿主 ctx（apply() 真实接线
 * 路由注册）。断言走 HTTP 响应与真实落盘配置，不复刻插件内部解析逻辑。
 */
import { Given, When, Then, After, setWorldConstructor } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../lib/index.js'
import { makeRequest, makeResponse } from '../../lib/harness.mjs'

const API = '/my-status-bar/api'

class World {
  constructor() {
    this.dir = mkdtempSync(join(tmpdir(), 'dsh-sb-feature-'))
    this.home = join(this.dir, 'home')
    process.env.DSH_HOME = this.home
    mkdirSync(this.home, { recursive: true })
    this.repo = join(this.dir, 'repo')
    mkdirSync(this.repo, { recursive: true })
    this.headers = new Map()
    this.routes = []
    this.last = null
    this.boot()
  }

  boot() {
    const world = this
    const ctx = {
      webServer: {
        register(route) {
          world.routes.push(route)
          return () => {}
        },
      },
      sessions: {
        get(id) {
          const header = world.headers.get(id)
          return header === undefined ? undefined : { header }
        },
      },
      get() {
        return undefined
      },
      effect(fn) {
        const dispose = fn()
        return () => {
          if (typeof dispose === 'function') dispose()
        }
      },
    }
    apply(ctx)
    this.route = this.routes.find((entry) => entry.path === API)
    assert.ok(this.route, 'plugin registered /my-status-bar/api')
  }

  async call(method, path, body) {
    const response = makeResponse()
    await this.route.handler(makeRequest(method, API + path, body), response)
    this.last = { status: response.status, payload: response.payload }
  }

  json() {
    return JSON.parse(this.last.payload)
  }
}

setWorldConstructor(World)

After(function () {
  delete process.env.DSH_HOME
  rmSync(this.dir, { recursive: true, force: true })
})

function git(world, ...args) {
  return execFileSync('git', args, { cwd: world.repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
}

Given('存在一个含未提交修改的临时 git 仓库', function () {
  writeFileSync(join(this.repo, 'README.md'), '# fixture\n', 'utf8')
  git(this, 'init')
  git(this, 'config', 'user.email', 'test@example.com')
  git(this, 'config', 'user.name', 'Test')
  git(this, 'add', 'README.md')
  git(this, 'commit', '-m', 'init')
  writeFileSync(join(this.repo, 'README.md'), '# fixture changed\n', 'utf8')
  writeFileSync(join(this.repo, 'notes.md'), 'draft\n', 'utf8')
})

Given('当前会话 {string} 的 header 指向该仓库且开始时间为 {int}', function (sessionId, createdAt) {
  this.headers.set(sessionId, { id: sessionId, createdAt, cwd: this.repo })
})

When('我查询会话 {string} 的状态栏快照', async function (sessionId) {
  await this.call('GET', '/snapshot?sessionId=' + encodeURIComponent(sessionId))
})

Then('快照返回 {int}', function (status) {
  assert.equal(this.last.status, status)
  assert.equal(this.json().ok, true)
})

Then('快照会话开始时间为 {int} 且工作目录为该仓库', function (createdAt) {
  const session = this.json().value.session
  assert.equal(session.createdAt, createdAt)
  assert.equal(session.cwd, this.repo)
})

Then('快照显示 git 分支非空且变更数不少于 {int}', function (minTotal) {
  const value = this.json().value
  assert.equal(value.gitState, 'ok')
  assert.equal(typeof value.git.branch, 'string')
  assert.ok(value.git.branch.length > 0, 'branch is non-empty')
  assert.ok(value.git.counts.total >= minTotal, 'change total >= ' + minTotal)
})

When('我读取状态栏显示配置', async function () {
  await this.call('GET', '/config')
})

Then('配置返回 {int} 且模式为 {string}', function (status, mode) {
  assert.equal(this.last.status, status)
  assert.equal(this.json().value.mode, mode)
})

When('我将状态栏配置更新为模式 {string} 与刷新间隔 {int}', async function (mode, pollMs) {
  await this.call('POST', '/config', JSON.stringify({ config: { mode, pollMs } }))
})

Then('配置返回 {int} 且模式为 {string} 且刷新间隔为 {int}', function (status, mode, pollMs) {
  assert.equal(this.last.status, status)
  const value = this.json().value
  assert.equal(value.mode, mode)
  assert.equal(value.pollMs, pollMs)
})

Then('状态栏配置文件已落盘且模式为 {string}', function (mode) {
  const file = join(this.home, 'my-status-bar', 'config.json')
  assert.ok(existsSync(file), 'config file exists')
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).mode, mode)
})

Then('快照包含磁盘、电池与网络字段', function () {
  const value = this.json().value
  assert.ok('disk' in value, 'disk field present')
  assert.ok('battery' in value, 'battery field present')
  assert.ok('network' in value, 'network field present')
  if (value.disk !== null) {
    assert.ok(value.disk.usedPct >= 0 && value.disk.usedPct <= 100, 'disk pct in range')
    assert.ok(value.disk.totalBytes > 0, 'disk total > 0')
  }
})

Then('配置包含 {int} 个显示项', function (count) {
  assert.equal(this.json().value.items.length, count)
})

Then('新增监控项磁盘、电池、网络默认关闭', function () {
  const items = this.json().value.items
  for (const id of ['disk', 'battery', 'network']) {
    const item = items.find((entry) => entry.id === id)
    assert.ok(item !== undefined, id + ' item present')
    assert.equal(item.enabled, false, id + ' disabled by default')
  }
})
