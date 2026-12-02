/**
 * 客户端插件的 **React stub**（dsh-shared/test-kit/react-stub.mjs）
 *
 * ## 为什么要有这个文件
 *
 * client 半是 `__ModuleLoader__` 拼接产物，靠 `registered.factory(require)` 注入依赖。
 * 测试要驱动它就必须给出一个 `react` 替身。仓库里这份替身此前被**复制了 24 份**
 * （`grep -l "function createElement(type" plugins/<插件>/test/<文件>.mjs`），每份实现细节
 * 各不相同：有的只有 `createElement`，有的带 stateful hooks，有的 hooks 共享槽位
 * （不同组件互相顶掉状态 → 断言出「面板渲染不出来」的假红）。
 *
 * 重复的代价不是行数，而是**语义分叉**：同一个 hook 在这份 stub 里是 no-op、
 * 在那份里是状态化的，于是「这段代码能不能渲染」取决于测试文件而不是被测代码。
 *
 * ## 用法
 *
 * ```js
 * import { createReactStub } from 'dsh-shared/test-kit/react-stub.mjs'
 *
 * const react = createReactStub()
 * const exportsObj = registered.factory((spec) => {
 *   if (spec === 'react') return react
 *   throw new Error('unexpected require: ' + spec)
 * })
 * ```
 *
 * ## 设计取舍
 *
 * - **hook 状态按「组件实例 + 序号」隔离**，与 React 一致：不同组件的 hook 不共享
 *   槽位。共享槽位时子组件的 hook 会顶掉父视图的槽位，表现为「列表渲染不出来」
 *   的假红（历史踩坑：dsh-my-memory 的提示词分区）。
 * - **effect 按依赖数组浅比较去重**（React 语义），不是每次都跑——每次都跑会让
 *   「副作用只执行一次」这类断言失去意义。
 * - 不实现 concurrent / Suspense / context：真需要它们时，说明该用真实
 *   react-dom 或宿主浏览器验证，而不是继续给 stub 加语义。
 */

/** 依赖数组浅比较（长度 + Object.is 逐项）。deps 为 undefined 时视为「每次都跑」。 */
function sameDeps(a, b) {
  if (a === undefined || b === undefined) return false
  if (a.length !== b.length) return false
  return a.every((value, index) => Object.is(value, b[index]))
}

/**
 * 创建一个 React 替身。
 *
 * @param {object} [options]
 * @param {object} [options.hooks] 额外注入的 hook（如业务自定义 hook），签名与 React 一致；
 *   不传时提供 createElement / useState / useEffect / useMemo / useCallback / useRef。
 * @returns {object} 可直接作为 `factory` 的 `react` 依赖；含 reset() 与 render()。
 */
export function createReactStub({ hooks = {} } = {}) {
  /** 当前正在渲染的组件实例 id（hook 槽位前缀）。 */
  let componentId = null
  /** 单次组件渲染内的 hook 序号。 */
  let hookIndex = 0
  const values = new Map()
  /** effect 键 → { deps, cleanup }。 */
  const effects = new Map()
  /** 组件实例身份计数（同名同判别键只算一个实例）。 */
  const seen = new Map()

  function createElement(type, props, ...children) {
    const p = props ? { ...props } : {}
    if (children.length === 1) p.children = children[0]
    else if (children.length > 1) p.children = children
    return { type, props: p }
  }

  function slot() {
    const key = `${componentId ?? 'root'}:${hookIndex}`
    hookIndex += 1
    return key
  }

  /** 以组件实例为界跑一次渲染：独立 hook 命名空间 + 序号归零，跑完还原调用方上下文。 */
  function withComponent(id, renderFn) {
    const outerId = componentId
    const outerIndex = hookIndex
    componentId = id
    hookIndex = 0
    try {
      return renderFn()
    } finally {
      componentId = outerId
      hookIndex = outerIndex
    }
  }

  /**
   * 渲染一个组件（隔离 hook 槽位）。
   *
   * 实例身份 = 组件名 + 判别键（scope / key / id），**同一身份重复渲染复用同一组
   * 槽位**——这正是 React 的语义：重渲染不改实例，所以 useState 的值会保留、
   * useEffect 只在依赖变化时重跑。曾经的写法每次渲染都自增 occurrence，于是每次
   * 都拿到新的槽位，状态永远回到初始值（表现为「点了没反应」式的假红）。
   *
   * 需要让"同名组件出现多次时各自独立"时，在 props 上给判别键（key / id / scope）。
   */
  function render(type, props) {
    const name = typeof type.name === 'string' && type.name !== '' ? type.name : 'anon'
    const discriminator =
      props !== null && typeof props === 'object' ? (props.scope ?? props.key ?? props.id ?? '') : ''
    return withComponent(`${name}:${discriminator}`, () => type(props))
  }

  /**
   * 每次调用都分配**全新**实例（不复用槽位）——对应"展开元素树时报错定位"这类场景：
   * 同一个函数组件在树里出现多次，不该共享状态。
   *
   * 与 render() 的区别只有实例身份：render 复用（React 重渲染语义），
   * renderFresh 自增（每次当作新挂载）。两者共用同一份 hook 实现与隔离规则。
   */
  function renderFresh(type, props) {
    const name = typeof type.name === 'string' && type.name !== '' ? type.name : 'anon'
    const discriminator =
      props !== null && typeof props === 'object' ? (props.scope ?? props.key ?? props.id ?? '') : ''
    const seed = `${name}:${discriminator}`
    const occurrence = seen.get(seed) ?? 0
    seen.set(seed, occurrence + 1)
    return withComponent(`${seed}#${occurrence}`, () => type(props))
  }

  return {
    createElement,
    /** 渲染作用域内 hook 序号归零（`withHookComponent` 的等价物，供自定义收集器复用）。 */
    withComponent,
    /** hook 槽位键（`${实例}:${序号}`）——自定义 hook 需要与 useState 共用同一套槽位时用它。 */
    slot,
    useState: (initial) => {
      const key = slot()
      if (!values.has(key)) {
        const value = typeof initial === 'function' ? initial() : initial
        values.set(key, [
          value,
          (next) => {
            const current = values.get(key)[0]
            values.set(key, [typeof next === 'function' ? next(current) : next, values.get(key)[1]])
          },
        ])
      }
      return values.get(key)
    },
    useEffect: (fn, deps) => {
      const key = slot()
      const previous = effects.get(key)
      const shouldRun = previous === undefined || deps === undefined || !sameDeps(previous.deps, deps)
      if (shouldRun) {
        previous?.cleanup?.()
        effects.set(key, { deps, cleanup: fn() })
      }
    },
    useMemo: (factory) => factory(),
    useCallback: (fn) => fn,
    useRef: (initial) => {
      const key = slot()
      if (!values.has(key)) values.set(key, [{ current: initial }, undefined])
      return values.get(key)[0]
    },
    render,
    renderFresh,
    /** 清空 hook 状态与实例计数（用例之间隔离，`beforeEach` 里调用）。 */
    reset: () => {
      componentId = null
      hookIndex = 0
      values.clear()
      effects.clear()
      seen.clear()
    },
    ...hooks,
  }
}

/**
 * 官方组件库（`@deepseek-ai/dsh-client-ui-primitives`）的最小替身——只渲染成语义化
 * 标签，不引入宿主实现。
 *
 * 为什么需要：插件视图会用 Button / Input / Pill；不给替身时 factory 抛
 * `unexpected require`，随便造一个又可能「测试通过、真机白屏」。
 */
export function createUiPrimitivesStub() {
  const el = (type, props, ...children) => {
    const p = props ? { ...props } : {}
    if (children.length === 1) p.children = children[0]
    else if (children.length > 1) p.children = children
    return { type, props: p }
  }
  return {
    Button: ({ variant: _variant, size: _size, icon, className, children, ...rest }) =>
      el(
        'button',
        { type: 'button', 'data-ui': 'button', className, ...rest },
        ...[icon, children].filter((x) => x !== undefined),
      ),
    Input: ({ icon: _icon, className, ...rest }) => el('span', { 'data-ui': 'input', className }, el('input', rest)),
    Pill: ({ active: _active, className, children, onClick, ...rest }) =>
      onClick
        ? el('button', { type: 'button', 'data-ui': 'pill', className, onClick, ...rest }, children)
        : el('span', { 'data-ui': 'pill', className }, children),
  }
}
