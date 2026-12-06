/**
 * mermaid 卡片（C 路）静态断言 + 纯函数单测。
 *
 * 判据来源：docs/归档/md渲染原型/重构契约.md §二/§四/§五/§七 + 原型
 * （docs/原型重构/dsh-md-render.html 3203–3361 / 3811–3841 / CSS 1617–1937）。
 *
 * 覆盖：
 *  · STYLES_MERMAID 的颜色纪律由 own-visual-language.mjs 统一守；本文件守的是
 *    结构契约里**运行时看不到**的那一条：解析层懒加载（mermaid / panzoom 走 assets，不进 bundle）；
 *  · 交互纪律：不写 classList / cssText / el.style，不新增 sidebarRightTabs；
 *  · 纯函数：类型 / 标题提取、导出文件名、缩放夹逼、降级引擎尺寸。
 * 卡片 / 工具条 / 扫描器的接线由 test/features 的 Gherkin 与 mermaid-*.mjs 的运行时用例覆盖，
 * 不在这里镜像源码文本（改写法即红、抓不到真 bug）。
 * 不依赖 lib/client.js（共享工作树里有他路中间态）。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createRenderStack,
  createPage,
  createReactStub,
  installGlobals,
  loadBundle,
  makeCodeBlock,
  makeElement,
} from './support/fake-dom.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

const MERMAID_FILES = [
  'src/client/parts/styles-mermaid.ts',
  'src/client/parts/mermaid-engine.ts',
  'src/client/parts/mermaid-card.ts',
  'src/client/parts/mermaid-toolbar.ts',
  'src/client/parts/mermaid-scan.ts',
  'src/client/parts/mermaid-export.ts',
  'src/client/parts/mermaid-zoom.ts',
  'src/client/parts/zoom-math.ts',
  'src/client/parts/zoom-fallback.ts',
]

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
const CODE = MERMAID_FILES.map((file) => stripComments(read(file))).join('\n')

// ── 纯函数抽取（TS 片段无 import/export，测试只取纯函数体做等价执行）──────
function balancedIndex(source, start, open, close) {
  let depth = 0
  for (let i = start; i < source.length; i += 1) {
    const c = source[i]
    if (c === open) depth += 1
    else if (c === close) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  throw new Error('unbalanced ' + open + ' from ' + String(start))
}

function stripParamTypes(params) {
  let out = ''
  let depth = 0
  let current = ''
  const flush = () => {
    const trimmed = current.trim()
    if (trimmed !== '') {
      const colon = trimmed.indexOf(':')
      out += (out === '' ? '' : ', ') + (colon >= 0 ? trimmed.slice(0, colon).trim() : trimmed)
    }
  }
  for (const ch of params) {
    if (ch === '{' || ch === '(' || ch === '[') depth += 1
    if (ch === '}' || ch === ')' || ch === ']') depth -= 1
    if (ch === ',' && depth === 0) {
      flush()
      current = ''
      continue
    }
    current += ch
  }
  flush()
  return out
}

function extractFunction(source, name) {
  const start = source.indexOf('function ' + name + '(')
  assert.notEqual(start, -1, 'function ' + name + ' not found')
  const parenStart = source.indexOf('(', start)
  const parenEnd = balancedIndex(source, parenStart, '(', ')')
  // 返回类型可能是对象字面量（如 : { w: number; h: number }）：跳过类型里的花括号。
  let braceStart = source.indexOf('{', parenEnd)
  let braceEnd = balancedIndex(source, braceStart, '{', '}')
  let next = braceEnd + 1
  while (next < source.length && /\s/.test(source[next])) next += 1
  if (source[next] === '{') {
    braceStart = next
    braceEnd = balancedIndex(source, braceStart, '{', '}')
  }
  const params = stripParamTypes(source.slice(parenStart + 1, parenEnd))
  return 'function ' + name + '(' + params + ') ' + source.slice(braceStart, braceEnd + 1)
}

function extractConst(source, name) {
  const start = source.indexOf('const ' + name)
  assert.notEqual(start, -1, 'const ' + name + ' not found')
  const eq = source.indexOf('=', start)
  let valueStart = eq + 1
  while (valueStart < source.length && /\s/.test(source[valueStart])) valueStart += 1
  const first = source[valueStart]
  if (first === '[' || first === '{') {
    const end = balancedIndex(source, valueStart, first, first === '[' ? ']' : '}')
    return 'const ' + name + ' = ' + source.slice(valueStart, end + 1)
  }
  return 'const ' + name + ' = ' + source.slice(valueStart, source.indexOf('\n', valueStart)).trim()
}

function loadPure(functionNames, constNames, source) {
  const code = constNames
    .map((name) => extractConst(source, name))
    .concat(functionNames.map((name) => extractFunction(source, name)))
    .join('\n')
  return new Function(code + '\nreturn { ' + functionNames.join(', ') + ' }')()
}

// ── 交互纪律（安全 / 宿主边界）─────────────────────────────────────────
test('交互纪律：不写 classList / cssText / el.style / 新 sidebarRightTabs', () => {
  assert.equal(/classList\.(add|remove|toggle|contains)/.test(CODE), false, 'no classList mutation')
  assert.equal(CODE.includes('cssText'), false, 'no cssText writes')
  assert.equal(/\b[A-Za-z_$][\w$]*\.style\./.test(CODE), false, 'no inline style writes')
  assert.equal(CODE.includes('sidebarRightTabs'), false, 'no right-sidebar tabs')
  // setAttribute 只写自有 data-* 标记或 SVG 几何属性
  const literalAttrs = [...CODE.matchAll(/\.setAttribute\(\s*'([^']+)'/g)].map((m) => m[1])
  const allowed = new Set(['aria-hidden', 'width', 'height', 'data-mdr-mm-engine'])
  for (const attr of new Set(literalAttrs)) assert.ok(allowed.has(attr), 'unexpected setAttribute: ' + attr)
  for (const constant of ['MERMAID_VIEW_ATTR', 'MERMAID_ENTRY_ATTR', 'MERMAID_STATE_ATTR', 'OFFSCREEN_ATTR']) {
    assert.ok(
      CODE.includes('setAttribute(' + constant) || CODE.includes('exports.' + constant),
      'attr used: ' + constant,
    )
  }
})

test('解析层懒加载：mermaid / panzoom 走 assets 路由，不打进 bundle（安全 / 启动预算纪律）', () => {
  // 运行时看不见「没内联」：bundle 里没有引擎字节、也没有 require 官方包，只能扫产物。
  const bundle = read('lib/client.js')
  assert.equal(/require\(['"]mermaid['"]\)/.test(bundle), false, 'no bundled mermaid')
  assert.equal(/require\(['"]panzoom['"]\)/.test(bundle), false, 'no bundled panzoom')
  assert.equal(bundle.includes('mermaidAPI'), false, '引擎字节不在 bundle 里')
  // 「按需 fetch 资产」的执行路径由 merged-core-behaviors.mjs（真引擎桩 → SVG）与
  // route-single-source.mjs（URL 来自 host 半真源）覆盖。
})

// ── 纯函数 ─────────────────────────────────────────────────────────────
test('纯函数：mermaid 类型 / 标题提取', () => {
  const scan = read('src/client/parts/mermaid-scan.ts')
  const api = loadPure(
    ['mermaidKindOf', 'mermaidTitleOf', 'mmCanonicalKind', 'mmSkipKindLine'],
    ['MM_KIND_NAMES'],
    scan,
  )
  assert.equal(api.mermaidKindOf('flowchart TD\n  A-->B'), 'flowchart')
  assert.equal(api.mermaidKindOf('graph LR\n  A-->B'), 'flowchart')
  assert.equal(api.mermaidKindOf('sequenceDiagram\n  A->>B: hi'), 'sequenceDiagram')
  // 12.2.0 新增 / 变体的关键字（裸名与 -beta 别名都识别，规范名去掉 -beta）
  for (const [source, kind] of [
    ['kanban\n  Todo\n    A', 'kanban'],
    ['timeline\n  title 发布节奏', 'timeline'],
    ['treemap-beta\n  "a"', 'treemap'],
    ['treemap\n  "a"', 'treemap'],
    ['radar-beta\n  axis a', 'radar'],
    ['venn-beta\n  set A', 'venn'],
    ['wardley-beta\n  A [1,2]', 'wardley'],
    ['swimlane-beta\n  A', 'swimlane'],
    ['ishikawa-beta\n  A', 'ishikawa'],
    ['cynefin-beta\n  A', 'cynefin'],
    ['treeView-beta\n  A', 'treeView'],
    ['agentflow-beta\n  A', 'agentflow'],
    ['railroad-beta\n  A', 'railroad'],
    ['usecase-beta\n  A', 'usecase'],
    ['eventmodeling\n  A', 'eventmodeling'],
    ['architectural note\n  A', 'mermaid'],
    ['unknown-beta\n  A', 'mermaid'],
  ]) {
    assert.equal(api.mermaidKindOf(source), kind, 'kind of ' + JSON.stringify(source))
  }
  assert.equal(api.mermaidKindOf('stateDiagram-v2\n  [*] --> A'), 'stateDiagram')
  assert.equal(api.mermaidKindOf('%%{init: {"theme":"dark"}}%%\nflowchart LR\n  A-->B'), 'flowchart')
  assert.equal(api.mermaidKindOf('plain words'), 'mermaid')
  assert.equal(api.mermaidTitleOf('---\ntitle: 重试流程图\n---\nflowchart TD\n  A-->B', 'flowchart'), '重试流程图')
  assert.equal(api.mermaidTitleOf('flowchart TD\n  accTitle: 请求链路\n  A-->B', 'flowchart'), '请求链路')
  assert.equal(api.mermaidTitleOf('flowchart TD\n  A-->B', 'flowchart'), 'flowchart')
})

test('纯函数：导出文件名按作用域 id 取序号', () => {
  const api = loadPure(['buildExportFileName'], [], read('src/client/parts/mermaid-export.ts'))
  assert.equal(api.buildExportFileName('mdr-mm-7', 'png'), 'mermaid-7.png')
  assert.equal(api.buildExportFileName('mdr-mm-12-fs', 'svg'), 'mermaid-12.svg')
  assert.equal(api.buildExportFileName('mdr-mm', 'svg'), 'mermaid-1.svg')
})

test('纯函数：缩放夹逼 50–200%（步进 25%）', () => {
  const math = read('src/client/parts/zoom-math.ts')
  // 夹逼上下界由下面三条运行时断言守（0.2→0.5 / 3→2 / 1.25 不变）；
  // 步进 1.25 由 mermaid-zoom.mjs 的 zoomEntry 用例守，不再镜像常量字面量。
  const api = loadPure(['zoomClamp'], ['ZOOM_MIN', 'ZOOM_MAX'], math)
  assert.equal(api.zoomClamp(0.2), 0.5)
  assert.equal(api.zoomClamp(3), 2)
  assert.equal(api.zoomClamp(1.25), 1.25)
})

test('纯函数：降级引擎按比例缩放 SVG 尺寸', () => {
  const api = loadPure(['fallbackSvgSize'], [], read('src/client/parts/zoom-fallback.ts'))
  assert.deepEqual(api.fallbackSvgSize({ w: 600, h: 250 }, 1.5), { w: 900, h: 375 })
  assert.deepEqual(api.fallbackSvgSize({ w: 100, h: 50 }, 0), { w: 100, h: 50 })
  assert.deepEqual(api.fallbackSvgSize({ w: 10, h: 10 }, 0.5), { w: 5, h: 5 })
})

// ── 卡片 / 工具条 / 全屏：运行时接线（原「源码文本镜像」断言的替代）──────────
/** 带真实 mermaid 引擎桩的装配：卡片能进 ready 态（否则工具条一半按钮是 disabled）。 */
function bootCard({ mermaidStub = true } = {}) {
  const scroll = makeElement('div', { 'data-conversation-scroll': 'true' })
  const page = installGlobals(createPage(scroll))
  if (mermaidStub) {
    page.window.mermaid = {
      initialize() {},
      render() {
        return Promise.resolve({ svg: '<svg class="mdr-diagram-svg" viewBox="0 0 600 300"></svg>' })
      },
    }
  }
  const react = createReactStub()
  const stack = createRenderStack(page, react)
  const loaded = loadBundle({ page, react, reactDom: stack.reactDom })
  loaded.exports.apply({ effect: (fn) => fn() })
  return { page, loaded, scroll }
}

const settleCard = () => new Promise((resolve) => setTimeout(resolve, 0))

test('卡片契约：MdrMermaidCard({source,kind,title}) 渲出卡头 / 类型 / 全屏原生 <dialog>', async () => {
  const { loaded, scroll } = bootCard()
  const block = makeCodeBlock({ lang: 'mermaid', code: 'flowchart TD\n  A --> B', fiber: false })
  block.querySelector('code').className = 'language-mermaid'
  scroll.appendChild(block)
  loaded.exports.apply({ effect: (fn) => fn() })
  await settleCard()
  await settleCard()

  const card = block.querySelector('div.mdr-mm-card')
  assert.ok(card, '卡片已挂上')
  assert.equal(card.getAttribute('data-mdr-mermaid'), 'true', '图表标记（其它注入点据此跳过三态控件）')
  assert.ok(card.querySelector('.mdr-mm-head'), '卡头已渲染')
  assert.equal(card.querySelector('.mdr-mm-title').textContent.includes('flowchart'), true, '标题胶囊取源码真值')
  assert.equal(card.querySelector('.mdr-mm-kind').textContent, 'flowchart', '类型 = 首个有效语句关键字')

  // 全屏 = 原生 <dialog>（页面内模态，不用浏览器 Fullscreen API），且带可读名。
  const dialog = card.querySelector('dialog')
  assert.ok(dialog, '全屏容器是原生 <dialog>')
  assert.equal(dialog.getAttribute('aria-label'), 'mermaid 全屏', 'dialog 有可读名')
  assert.equal(typeof dialog.showModal, 'function', '用原生模态打开（showModal）')
})

test('工具条：视图三段 + 「渲染为…」底栏三态 + 更多菜单（含缩放模式分组）', async () => {
  const { loaded, scroll } = bootCard()
  const block = makeCodeBlock({ lang: 'mermaid', code: 'flowchart TD\n  A --> B', fiber: false })
  block.querySelector('code').className = 'language-mermaid'
  scroll.appendChild(block)
  loaded.exports.apply({ effect: (fn) => fn() })
  await settleCard()
  await settleCard()

  const card = block.querySelector('div.mdr-mm-card')
  assert.ok(card, '卡片已挂上')
  const modeBar = card.querySelector('.mdr-mm-foot')
  assert.ok(modeBar, '底栏已渲染')
  assert.equal(modeBar.textContent.includes('渲染为…'), true, '「渲染为…」标签常显')
  const modes = card.querySelectorAll('.mdr-mm-mode')
  assert.deepEqual(
    modes.map((btn) => btn.textContent.trim()),
    ['图表', 'Markdown', '源码'],
    '底栏三态：图表 / Markdown / 源码',
  )
  assert.equal(modes[0].getAttribute('aria-pressed'), 'true', '图表态默认选中（aria-pressed）')

  const menu = card.querySelector('.mdr-mm-menu')
  assert.ok(menu, '「更多」菜单已渲染')
  const labels = menu.querySelectorAll('.mdr-mm-menu-label').map((node) => node.textContent)
  assert.deepEqual(labels, ['缩放模式'], '菜单里有「缩放模式」分组标签（且只有这一组）')
  const radios = menu.querySelectorAll('[role=menuitemradio]')
  assert.equal(radios.length, 2, '缩放模式两个单选项（适应容器 / 适应宽度）')
  assert.equal(radios[0].getAttribute('aria-checked'), 'true', '当前项 aria-checked=true')
})

test('扫描器契约：scanMermaidBlocks / teardownMermaid 由产物导出，稳定窗口可读', () => {
  const { loaded } = bootCard({ mermaidStub: false })
  assert.equal(typeof loaded.exports.scanMermaidBlocks, 'function', 'scanMermaidBlocks 导出')
  assert.equal(typeof loaded.exports.teardownMermaid, 'function', 'teardownMermaid 导出')
  assert.equal(typeof loaded.exports.STREAM_SETTLE_MS, 'number', '流式稳定窗口可读')
  assert.ok(loaded.exports.STREAM_SETTLE_MS > 0, '窗口是正数毫秒')
})

// ── 缩放锚点：程序性缩放后的居中补偿（运行时；原 static-assertions 的函数名镜像替代）──
/** panzoom 桩：只记录调用。 */
function panzoomRecorder() {
  const made = []
  function Panzoom(element, options) {
    const api = {
      element,
      options,
      scale: 1,
      calls: [],
      zoom(scale, opts) {
        api.calls.push(['zoom', scale, opts])
        api.scale = scale
        return scale
      },
      pan(x, y, opts) {
        api.calls.push(['pan', x, y, opts])
        return { x, y }
      },
      getScale: () => api.scale,
      destroy() {},
    }
    made.push(api)
    return api
  }
  Panzoom.made = made
  return Panzoom
}

test('缩放锚点：程序性缩放后把变换层垂直居中（竖向长图不被锚点甩出可视区）', async () => {
  // 夹具：卡片 > 裁剪容器(600×300) > 变换层 > svg（固有 300×200，长于容器才需补偿）。
  const scroll = makeElement('div', { 'data-conversation-scroll': 'true' })
  const root = makeElement('div', { className: 'mdr-mm-card mdr-root', 'data-mdr-mm': 'mdr-mm-9' })
  const frame = makeElement('div', { className: 'mdr-mm-body mdr-mm-frame' })
  frame.offsetWidth = 600
  frame.offsetHeight = 300
  const box = makeElement('div', { className: 'mdr-mm-canvas' })
  box.offsetWidth = 600
  box.offsetHeight = 300
  const svg = makeElement('svg')
  svg.viewBox = { baseVal: { width: 600, height: 400 } }
  svg._rect = { width: 300, height: 200 }
  box.appendChild(svg)
  frame.appendChild(box)
  root.appendChild(frame)
  scroll.appendChild(root)

  const page = installGlobals(createPage(scroll))
  const react = createReactStub()
  const stack = createRenderStack(page, react)
  const loaded = loadBundle({ page, react, reactDom: stack.reactDom })
  const Panzoom = panzoomRecorder()
  page.window.Panzoom = Panzoom
  try {
    loaded.exports.zoomEntry('mdr-mm-9', 'in')
    for (let i = 0; i < 5; i += 1) await settleCard()
    const api = Panzoom.made[0]
    assert.ok(api, '引擎已绑定')
    const pans = api.calls.filter((call) => call[0] === 'pan')
    assert.ok(pans.length >= 1, '缩放过一次就补偿一次（否则锚点落在容器外）')
    // 补偿量 = ((容器高 - 图高) / 2) × (引擎的坐标系系数)，其中图高与系数都取**补偿那一刻**的缩放比
    // （补偿紧跟在 zoom 之后，而不是本轮最终缩放比）。
    const panIndex = api.calls.lastIndexOf(pans.at(-1))
    const zoomBefore = api.calls
      .slice(0, panIndex)
      .filter((call) => call[0] === 'zoom')
      .at(-1)
    const scaleAtCompensation = zoomBefore === undefined ? 1 : zoomBefore[1]
    const k = loaded.exports.zoomStates.get(box).translateInScaledSpace ? 1 / scaleAtCompensation : 1
    const expected = ((300 - 200 / scaleAtCompensation) / 2) * k
    assert.equal(pans.at(-1)[1], 0, '水平方向不补偿（变换层宽 = 容器宽，内容已居中）')
    assert.ok(
      Math.abs(pans.at(-1)[2] - expected) < 1e-6,
      '垂直补偿量按引擎坐标系折算：期望 ' + expected + '，实际 ' + pans.at(-1)[2],
    )
  } finally {
    delete page.window.Panzoom
  }
})
