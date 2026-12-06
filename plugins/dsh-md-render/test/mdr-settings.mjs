/**
 * 设置页（C 路）**运行时**行为单测 + 两条源码纪律。
 *
 * 判据来源：docs/归档/md渲染原型/重构契约.md §一（注册不变）/§四/§五 + 原型
 * （docs/原型重构/dsh-md-render.html 3843–4064 + CSS 2070–2356）。
 *
 * 覆盖（全部执行真实代码 —— lib/client.js 产物 + 真实设置页组件）：
 *  · 视图：渲染 / 关于 双 tab（role=tablist / tabpanel、data-mdr-set-tab）、7 个开关
 *    （role=switch + aria-checked + .mdr-switch）、分组头计数徽标、底部保存 / 恢复默认；
 *  · 开关表覆盖 host 半 schema 的每个布尔键（与 config.ts 的默认值逐键对齐）；
 *  · 保存走 PUT + 保存后立即生效（setRenderOptions）+ 「已保存」行；恢复默认写回默认值；
 *  · 加载失败按原因（404 / 403 / 网络）给提示 + 重试重新拉取；
 *  · 注册契约里必须固定的对外标识：页签 order=90、label 是惰性函数（跟随宿主语言）；
 *  · 源码纪律（运行时看不见「没写」，只能扫源码）：样式不吃官方调色板 / 裸十六进制；
 *    不写 classList / cssText / el.style，不新增 sidebarRightTabs。
 * 旧版本文件里的「源码文本镜像」断言（函数签名 / 常量字面量 / 文案 key 清单 / 样式聚合那行）
 * 已按「等价重写就红、抓不到真 bug」的判据删除，行为改由本文件的运行时用例守。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPage, installGlobals, loadBundle } from './support/fake-dom.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

const SETTINGS_FILES = [
  'src/client/parts/styles-settings.ts',
  'src/client/settings/strings.ts',
  'src/client/settings/view.ts',
  'src/client/settings/index.ts',
]
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
const CODE = SETTINGS_FILES.map((file) => stripComments(read(file))).join('\n')
const SETTINGS_CSS = read('src/client/parts/styles-settings.ts')

// ── 运行时夹具：带状态槽的 react 桩 + slots 桩（React hook 链语义）──────────
function createStatefulReact() {
  let hookIndex = 0
  const hookState = []
  const effectRan = []
  const createElement = (type, props, ...children) => ({
    type,
    props: { ...(props || {}), children: children.flat() },
  })
  return {
    createElement,
    useState: (initial) => {
      const i = hookIndex++
      if (hookState[i] === undefined) hookState[i] = typeof initial === 'function' ? initial() : initial
      const set = (v) => {
        hookState[i] = typeof v === 'function' ? v(hookState[i]) : v
      }
      return [hookState[i], set]
    },
    useEffect: (fn) => {
      const i = hookIndex++
      if (effectRan[i] === true) return
      effectRan[i] = true
      fn()
    },
    reset() {
      hookIndex = 0
      hookState.length = 0
      effectRan.length = 0
    },
    rerender() {
      hookIndex = 0
    },
  }
}

/** 展开元素树（函数组件被调用展开；字符串收成 { text }）。 */
function collect(node, out = []) {
  if (node === null || node === undefined || node === false || node === true) return out
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out)
    return out
  }
  if (typeof node === 'string' || typeof node === 'number') {
    out.push({ text: String(node) })
    return out
  }
  if (typeof node.type === 'function') {
    collect(node.type(node.props), out)
    return out
  }
  out.push(node)
  collect(node.props && node.props.children, out)
  return out
}

const byClass = (nodes, className) =>
  nodes.filter(
    (n) => typeof (n.props && n.props.className) === 'string' && n.props.className.split(/\s+/).includes(className),
  )

/** 默认 fetch 桩：GET 配置成功（空配置 = 全部默认开）；PUT 记录调用并在下一 tick 成功。 */
function makeFetch() {
  const calls = []
  const fetchImpl = (url, init) => {
    calls.push({ url: String(url), init: init || {} })
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ ok: true, value: {} }),
    })
  }
  return { calls, fetchImpl }
}

/** 装页面 + react + bundle；返回 loaded 与语言可控的宿主文档。 */
function boot({ fetchImpl } = {}) {
  const page = installGlobals(createPage())
  // 宿主把 UI 语言同步到 <html lang>（strings.ts 的一级来源）；缺省中文便于逐字断言。
  page.document.documentElement = { lang: 'zh-CN' }
  const react = createStatefulReact()
  const loaded = loadBundle({ page, react })
  const fetchSpy = makeFetch()
  globalThis.fetch = fetchImpl || fetchSpy.fetchImpl
  return { page, react, loaded, calls: fetchSpy.calls }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** 渲染设置页并返回元素列表（首渲染加载中 → effect 完成后重渲染）。 */
async function renderSettings(react, component) {
  react.reset()
  component(undefined)
  await flush()
  react.rerender()
  return collect(component(undefined))
}

// ── 源码纪律（B 类：运行时看不见「没做某事」）─────────────────────────────
test('设置页样式不吃官方调色板（无裸十六进制 / 无 shiki token）', () => {
  assert.equal(/#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])/.test(SETTINGS_CSS), false, 'no bare hex colors')
  assert.equal(SETTINGS_CSS.includes('--shiki-token-'), false, 'no shiki palette')
})

test('交互纪律：不写 classList / cssText / el.style / 新 sidebarRightTabs', () => {
  assert.equal(/classList\.(add|remove|toggle|contains)/.test(CODE), false, 'no classList mutation')
  assert.equal(CODE.includes('cssText'), false, 'no cssText writes')
  assert.equal(/\b[A-Za-z_$][\w$]*\.style\./.test(CODE), false, 'no inline style writes')
  assert.equal(CODE.includes('sidebarRightTabs'), false, 'no right-sidebar tabs')
})

// ── 视图（运行时）──────────────────────────────────────────────────────
test('视图：渲染 / 关于 双 tab（role=tablist / data-mdr-set-tab / 当前项 aria-selected）', async () => {
  const { react, loaded } = boot()
  const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)

  const tablist = nodes.find((n) => n.props && n.props.role === 'tablist')
  assert.ok(tablist, 'tablist 已渲染')
  const tabButtons = nodes.filter((n) => n.props && n.props['data-mdr-set-tab'] !== undefined)
  assert.deepEqual(
    tabButtons.map((n) => n.props['data-mdr-set-tab']),
    ['render', 'about'],
    '渲染 / 关于 两个页签',
  )
  assert.equal(nodes.filter((n) => n.props && n.props.role === 'tabpanel').length, 1, '未切到关于时只有渲染面板')
  assert.equal(tabButtons[0].props['aria-selected'], true, '当前页签 aria-selected')
  assert.equal(tabButtons[1].props['aria-selected'], false, '非当前页签 aria-selected=false')
  const head = nodes.find((n) => n.props && n.props.className === 'mdr-set-head')
  assert.ok(head, '插件头已渲染')
  const sub = nodes.find((n) => n.props && n.props.className === 'mdr-set-sub')
  assert.ok(sub && String(sub.props.children).length > 0, '插件简介有文案')
})

test('视图：7 个开关（role=switch / aria-checked 默认开）+ 分组计数徽标 + 底部操作', async () => {
  const { react, loaded } = boot()
  const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)
  const switches = byClass(nodes, 'mdr-switch')
  assert.equal(switches.length, 7, '三组共 7 个开关')
  for (const toggle of switches) {
    assert.equal(toggle.props.role, 'switch', '开关有 role=switch')
    assert.equal(toggle.props['aria-checked'], true, '默认全开（aria-checked）')
    assert.equal(typeof toggle.props.onClick, 'function', '开关可点击')
  }
  const pills = nodes.filter(
    (n) => typeof (n.props && n.props.className) === 'string' && n.props.className.includes('mdr-pill mdr-pill-'),
  )
  assert.ok(pills.length >= 3, '分组头计数徽标用 pill 修饰类')
  assert.ok(byClass(nodes, 'mdr-set-save').length === 1, '保存按钮')
  assert.ok(byClass(nodes, 'mdr-set-reset').length === 1, '恢复默认按钮')
  for (const text of ['保存', '恢复默认', 'Markdown', '思考块', 'Mermaid 图表']) {
    assert.ok(
      nodes.some((n) => n.text === text),
      '底部操作 / 分组标题文案已渲染：' + text,
    )
  }
  // 三组分组头图标名（来自产物导出的开关表），图标缺失只会静默留白。
  const icons = loaded.exports.MD_RENDER_SWITCH_GROUPS.map((group) => group.icon)
  assert.deepEqual(icons, ['markdown', 'pencil', 'chart'], '三组分组头图标名')
})

test('视图：切到「关于」页签 → 关于面板出现、渲染面板隐藏（tab-gated）', async () => {
  const { react, loaded } = boot()
  const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)
  const aboutTab = nodes.find((n) => n.props && n.props['data-mdr-set-tab'] === 'about')
  assert.ok(aboutTab, '关于页签已渲染')
  aboutTab.props.onClick()
  react.rerender()
  const next = collect(loaded.exports.MdrSettingsView(undefined))
  const panels = next.filter((n) => n.props && n.props.role === 'tabpanel').map((n) => n.props['aria-label'])
  assert.deepEqual(panels, ['渲染设置', '关于'], '两个面板都在（渲染面板用 hidden 收起）')
  const renderPanel = next.find((n) => n.props && n.props['aria-label'] === '渲染设置')
  assert.equal(renderPanel.props.hidden, true, '渲染面板被 tab 状态隐藏')
  assert.ok(
    next.some((n) => n.text === '关于 dsh-md-render'),
    '关于面板内容已渲染',
  )
})

test('纯函数：开关取值默认开、显式 false 才关', () => {
  const { loaded } = boot()
  const on = loaded.exports.mdrSwitchOn
  assert.equal(on({}, 'markdown', 'copyButton'), true, '空对象 → 默认开')
  assert.equal(on(null, 'mermaid', 'render'), true, 'null → 默认开')
  assert.equal(on({ markdown: undefined }, 'markdown', 'copyButton'), true, '段缺失 → 默认开')
  assert.equal(on({ markdown: { copyButton: false } }, 'markdown', 'copyButton'), false, '显式 false → 关')
  assert.equal(on({ thinking: { defaultExpanded: false } }, 'thinking', 'defaultExpanded'), false, '思考段同样')
})

test('纯函数：默认草稿覆盖全部 schema 键且全开（与 host 半默认值逐键一致）', () => {
  const { loaded } = boot()
  assert.deepEqual(
    loaded.exports.mdrDefaultDraft(),
    loaded.exports.DEFAULT_RENDER_OPTIONS,
    '设置页默认草稿 == host 半默认值（否则「恢复默认」会把用户的段清空）',
  )
})

test('开关表覆盖 host 半 schema 的每个布尔键（与 config.ts 默认值逐键对齐）', () => {
  const { loaded } = boot()
  const schema = loaded.exports.DEFAULT_RENDER_OPTIONS
  const covered = loaded.exports.MD_RENDER_SWITCH_GROUPS.flatMap((group) =>
    group.items.map((item) => item.section + '.' + item.key),
  )
  const expected = Object.entries(schema).flatMap(([section, keys]) =>
    Object.keys(keys).map((key) => section + '.' + key),
  )
  assert.deepEqual([...covered].sort(), [...expected].sort(), '设置页开关与 host 半 schema 一一对应（不漏不多）')
  assert.equal(loaded.exports.MD_RENDER_SWITCH_GROUPS.length, 3, '三组')
  for (const group of loaded.exports.MD_RENDER_SWITCH_GROUPS) {
    assert.equal(typeof group.icon, 'string', '分组有图标名')
    assert.ok(group.icon !== '', '分组图标名非空')
    assert.ok(group.items.length > 0, '分组至少一个开关')
  }
})

test('保存：走 PUT 发全量草稿 → 保存后立即生效 + 「已保存」行', async () => {
  const { react, loaded, calls } = boot()
  const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)
  const switches = byClass(nodes, 'mdr-switch')
  switches[0].props.onClick() // 关掉第一个开关（分组的第一个布尔键）
  react.rerender()
  const opened = collect(loaded.exports.MdrSettingsView(undefined))
  assert.equal(byClass(opened, 'mdr-switch')[0].props['aria-checked'], false, '点击后开关状态翻转')

  const save = byClass(opened, 'mdr-set-save')[0]
  assert.ok(save, '保存按钮已渲染')
  save.props.onClick()
  await flush()

  const put = calls.filter((call) => call.init.method === 'PUT')
  assert.equal(put.length, 1, '保存发一次 PUT')
  const body = JSON.parse(put[0].init.body)
  const key = loaded.exports.MD_RENDER_SWITCH_GROUPS[0].items[0]
  assert.equal(body[key.section][key.key], false, 'PUT 携带全量草稿里的新值')

  react.rerender()
  const saved = collect(loaded.exports.MdrSettingsView(undefined))
  assert.ok(
    saved.some((n) => n.text === '已保存'),
    '保存成功后点亮「已保存」行',
  )
  // 立即生效：模块级生效配置已同步（不等 patch 热重载）
  const applied = loaded.exports.readConfig({})
  assert.equal(applied[key.section][key.key], false, '保存后 setRenderOptions 立即应用（不等热重载）')
})

test('恢复默认：写回默认值并已保存', async () => {
  const { react, loaded, calls } = boot()
  const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)
  const reset = byClass(nodes, 'mdr-set-reset')[0]
  assert.ok(reset, '恢复默认按钮已渲染')
  reset.props.onClick()
  await flush()
  const put = calls.filter((call) => call.init.method === 'PUT')
  assert.equal(put.length, 1, '恢复默认发一次 PUT')
  assert.deepEqual(JSON.parse(put[0].init.body), loaded.exports.DEFAULT_RENDER_OPTIONS, '写回的是 host 半默认值')
  react.rerender()
  const after = collect(loaded.exports.MdrSettingsView(undefined))
  assert.ok(
    after.some((n) => n.text === '已保存'),
    '恢复默认后同样点亮「已保存」',
  )
})

test('加载失败：按失败原因给针对性提示，重试重新拉取', async () => {
  const attempts = []
  const failWith = (status) => (url, init) => {
    attempts.push({ url: String(url), init: init || {} })
    if (init && init.method === 'PUT') {
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true }) })
    }
    if (status === 0) return Promise.reject(new Error('offline'))
    return Promise.resolve({ ok: false, status, json: () => Promise.resolve({}) })
  }
  const cases = [
    [404, '路由不存在'],
    [403, '安全围栏'],
    [0, '网络错误'],
  ]
  for (const [status, hint] of cases) {
    const { react, loaded } = boot({ fetchImpl: failWith(status) })
    const nodes = await renderSettings(react, loaded.exports.MdrSettingsView)
    assert.ok(
      nodes.some((n) => n.text === '配置加载失败'),
      'HTTP ' + String(status) + '：错误标题已渲染',
    )
    assert.ok(
      nodes.some((n) => typeof n.text === 'string' && n.text.includes(hint)),
      'HTTP ' + String(status) + '：提示指向真实原因（' + hint + '）',
    )
    const retry = byClass(nodes, 'mdr-set-reset')[0]
    assert.ok(retry, '重试按钮已渲染')
    assert.deepEqual([].concat(retry.props.children), ['重试'], '重试按钮文案')
    const before = attempts.length
    retry.props.onClick()
    await flush()
    assert.ok(attempts.length > before, 'HTTP ' + String(status) + '：重试重新发 GET')
  }
})

// ── 注册契约里必须固定的对外标识（运行时读取，不镜像源码文本）─────────────
test('注册契约：页签 order=90、label 是惰性函数（跟随宿主语言）', () => {
  const { page, loaded } = boot()
  const registered = []
  const slots = {
    inject: (name, register) => {
      registered.push({ name, ...register() })
      return () => {}
    },
    register: (options, component) => ({ options, component }),
  }
  loaded.exports.apply({
    effect: (fn) => fn(),
    get: (name, strict = true) => (strict ? undefined : slots),
  })
  const tab = registered.find((entry) => entry.name === 'settings.plugins.tab')
  assert.ok(tab, '设置页签已注册')
  assert.equal(tab.options.order, 90, '页签顺序固定为 90（合并前三插件取最前者）')
  assert.equal(typeof tab.component, 'function', '页签组件是函数')
  assert.equal(typeof tab.options.label, 'function', 'label 是惰性函数（能跟随语言切换）')
  page.document.documentElement.lang = 'zh-CN'
  assert.equal(tab.options.label(), '渲染', '中文宿主 → 渲染')
  page.document.documentElement.lang = 'en-US'
  assert.equal(tab.options.label(), 'Rendering', '英文宿主 → 换语言后立即跟随（惰性求值）')
})
