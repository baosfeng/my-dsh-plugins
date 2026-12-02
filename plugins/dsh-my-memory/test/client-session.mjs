/**
 * Client mount test (issue #104 的替代契约)：面板打开时只读两个端点——
 * GET /my-memory/api/config（字数提示）与 GET /my-memory/api/memory?scope=global。
 * 项目记忆已整体移除，因此既不再有 GET /my-memory/api/session（会话 cwd 解析），
 * 也不再有 scope=project / cwd 参数。
 *
 * 本文件只保留**独有**的「请求面」契约（挂载几次、请求几条、带什么参数）。
 * tab 注册 / 三个 tab 标签 / 只请求 global scope / 不请求 /session /
 * 不请求 candidates / 不解析 cwd 这些断言与 test/client-render.mjs 客观重复，
 * 按去重规则只在 client-render.mjs 保留一份（见该文件同名用例）。
 *
 * 结构：夹具（react stub / browser globals / bundle 加载器）在模块顶层且不含
 * 断言，断言全部落在 test 体内；fetch 记录与响应队列由 beforeEach 重置。
 */
import { test, beforeEach } from 'vitest'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createReactStub } from 'dsh-shared/test-kit/react-stub.mjs'

// ── stubbed react (stateful hooks, per component instance) ────────────────
const react = createReactStub()
const { createElement, useState, useEffect, renderFresh: renderComponent } = react
const stubbed = { createElement, useState, useEffect }

const uiPrimitives = {
  Button: ({ variant: _variant, size: _size, icon, className, children, ...rest }) =>
    createElement('button', { type: 'button', 'data-ui': 'button', className, ...rest }, icon, children),
  Input: ({ icon: _icon, className, ...rest }) =>
    createElement('span', { 'data-ui': 'input', className }, createElement('input', rest)),
  Pill: ({ active: _active, className, children, onClick, ...rest }) =>
    onClick
      ? createElement('button', { type: 'button', 'data-ui': 'pill', className, onClick, ...rest }, children)
      : createElement('span', { 'data-ui': 'pill', className }, children),
}

function assertRenderableTypes(node, path = 'tab[settings.plugins.tab]') {
  if (node === null || node === undefined || typeof node === 'boolean') return
  if (typeof node === 'string' || typeof node === 'number') return
  if (Array.isArray(node)) {
    node.forEach((child, i) => assertRenderableTypes(child, path + '[' + i + ']'))
    return
  }
  const type = node.type
  if (type === undefined || type === null) {
    throw new Error('React error #130: Element type is invalid at ' + path + ' (got: ' + String(type) + ')')
  }
  if (typeof type === 'string') {
    assertRenderableTypes(node.props?.children, path + '<' + type + '>')
    return
  }
  if (typeof type === 'function') {
    assertRenderableTypes(renderComponent(type, node.props ?? {}), path + '<' + (type.name || 'anonymous') + '>')
    return
  }
  throw new Error('React error #130: Element type is invalid at ' + path + ' (got: ' + typeof type + ')')
}

// ── browser globals：仍给出会话 id，用于证明面板即使能读到它也不再解析 cwd ──
let registered = null
// 无当前会话（no-session）场景：面板不依赖会话 id 也能拉到全局记忆（项目记忆已移除）
global.localStorage = { getItem: () => null }
Object.defineProperty(global, 'navigator', { value: { language: 'zh-CN' }, configurable: true })

const BUNDLE_SOURCE = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

const PROMPTS_RESPONSE = {
  ok: true,
  value: { items: [{ id: 'gp-seed', title: '中文思考', text: '中文思考。', enabled: true, order: 10 }] },
}
const CONFIG_RESPONSE = { ok: true, value: { maxEntryLength: 50 } }
const GLOBAL_VALUE = {
  ok: true,
  value: {
    scope: 'global',
    cwd: '',
    projectRoot: '',
    items: [{ id: 'g1', desc: '回复使用中文', createdAt: 1, updatedAt: 2 }],
  },
}

/**
 * 取一份干净的产物 + 受控的 fetch 队列（夹具，无断言）。
 *
 * agent 记忆面板挂载即拉一次（issue #502）：给固定空响应，不占 FIFO。
 */
function createHarness() {
  const fetchCalls = []
  const cannedResponses = []
  global.fetch = (url, options) => {
    const target = String(url)
    fetchCalls.push({ url: target, options })
    const fixed =
      options !== undefined
        ? null
        : target === '/my-memory/api/prompts'
          ? PROMPTS_RESPONSE
          : target === '/my-memory/api/config'
            ? CONFIG_RESPONSE
            : target === '/my-memory/api/agent-memory'
              ? { ok: true, value: { items: [] } }
              : null
    const canned = fixed ??
      cannedResponses.shift() ?? {
        ok: true,
        value: { scope: 'global', cwd: '', projectRoot: '', items: [] },
      }
    return Promise.resolve({ json: () => Promise.resolve(canned) })
  }
  global.window = {
    __ModuleLoader__: {
      load: (registration) => {
        registered = registration
      },
    },
    location: { href: 'http://127.0.0.1:3080/app', search: '' },
  }
  eval(BUNDLE_SOURCE)
  const exportsObj = registered.factory((spec) => {
    if (spec === 'react') return stubbed
    if (spec === '@deepseek-ai/dsh-client-ui-primitives') return uiPrimitives
    throw new Error('unexpected require: ' + spec)
  })
  // ── mock slots service + context ───────────────────────────────────────────
  let capturedTab = null
  const mockSlots = {
    inject: (name, register) => {
      const registeredTab = register()
      if (name === 'settings.plugins.tab') capturedTab = registeredTab
      return () => {}
    },
    register: (options, component) => ({ options, component }),
  }
  const ctx = {
    get: (name, strict = true) => (name === 'slots' ? (strict ? undefined : mockSlots) : undefined),
    effect: (fn) => fn(),
  }
  exportsObj.apply(ctx)
  return { exportsObj, capturedTab, fetchCalls, cannedResponses }
}

/** 渲染一次面板；每次都校验元素类型合法（React error #130 防回归）。 */
function renderView(capturedTab) {
  return react.withComponent('root', () => {
    const tree = capturedTab.component({})
    // 只渲染一次根组件：第二次渲染会拿到新的 hook 槽位，effect 会重复触发
    // （表现为 config 端点被请求两次）。元素类型校验复用同一棵树。
    assertRenderableTypes(tree)
    return tree
  })
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

/** 挂载面板并把首屏数据拉完（夹具）。 */
async function boot(capturedTab, cannedResponses) {
  cannedResponses.push(GLOBAL_VALUE)
  renderView(capturedTab)
  await tick()
  return renderView(capturedTab)
}

beforeEach(() => {
  react.reset()
})

// ── 请求面：只有 /config + /memory?scope=global；/session 端点已删除、不请求 cwd ──

test('the panel never requests the removed /my-memory/api/session endpoint', async () => {
  const { capturedTab, fetchCalls, cannedResponses } = createHarness()
  await boot(capturedTab, cannedResponses)
  const sessionCalls = fetchCalls.filter((c) => c.url.includes('/session'))
  assert.equal(sessionCalls.length, 0, 'panel never requests /my-memory/api/session (endpoint removed)')
})

test('the panel reads the entry-length config exactly once per mount', async () => {
  const { capturedTab, fetchCalls, cannedResponses } = createHarness()
  await boot(capturedTab, cannedResponses)
  const configCalls = fetchCalls.filter((c) => c.url === '/my-memory/api/config')
  assert.equal(configCalls.length, 1, 'panel reads the entry-length config once')
  // 项目 scope 与候选端点同属「已整体移除」的请求面：正例（config）之外不得再出现。
  const projectCalls = fetchCalls.filter((c) => c.url.includes('scope=project'))
  assert.equal(projectCalls.length, 0, 'project scope is never requested')
  const candidateCalls = fetchCalls.filter((c) => c.url.includes('/candidates'))
  assert.equal(candidateCalls.length, 0, 'candidate endpoint removed from the client')
})

test('re-rendering the mounted panel does not re-issue the mount reads', async () => {
  const { capturedTab, fetchCalls, cannedResponses } = createHarness()
  await boot(capturedTab, cannedResponses)
  const memoryAfterBoot = fetchCalls.filter((c) => c.url.startsWith('/my-memory/api/memory')).length
  const configAfterBoot = fetchCalls.filter((c) => c.url === '/my-memory/api/config').length
  // 重复渲染（面板重绘 / 切 tab）不得重新触发挂载期请求：单体挂载只读一次。
  for (let i = 0; i < 3; i += 1) renderView(capturedTab)
  await tick()
  assert.equal(
    fetchCalls.filter((c) => c.url.startsWith('/my-memory/api/memory')).length,
    memoryAfterBoot,
    're-rendering does not re-fetch memory',
  )
  assert.equal(
    fetchCalls.filter((c) => c.url === '/my-memory/api/config').length,
    configAfterBoot,
    're-rendering does not re-read the entry-length config',
  )
  assert.equal(
    fetchCalls.filter((c) => c.url.includes('/session')).length,
    0,
    'no /session request appears after re-rendering either',
  )
  // 全局记忆是唯一的数据面：任何请求都不带 cwd 参数（项目记忆已整体移除）。
  assert.ok(!fetchCalls.some((c) => c.url.includes('cwd=')), 'no request ever carries a cwd parameter')
})
