/**
 * dsh-shared/test-kit/react-stub.mjs 自身的契约测试。
 *
 * 为什么这个文件必须有测试：stub 是所有 client 测试的**地基**——它的 hook 语义
 * 一旦退化（比如又变成"每次渲染新实例"），故障会以"某个插件面板渲染不出来"的
 * 形式出现在下游 12 个插件里，定位成本极高。这里把四条关键语义钉死。
 */
import { test, beforeEach } from 'vitest'
import assert from 'node:assert/strict'

import { createReactStub, createUiPrimitivesStub } from '../test-kit/react-stub.mjs'

let react
beforeEach(() => {
  react = createReactStub()
})

test('createElement：单 child 直接赋值，多 child 组装数组（与 React 一致）', () => {
  const one = react.createElement('div', { a: 1 }, 'x')
  assert.equal(one.props.children, 'x')
  assert.equal(one.props.a, 1)
  assert.equal(one.type, 'div')

  const many = react.createElement('div', null, 'a', 'b')
  assert.deepEqual(many.props.children, ['a', 'b'])

  const none = react.createElement('div', null)
  assert.equal('children' in none.props, false, '无 child 时不写 children 键')
})

test('useState：同一实例重渲染保留状态（render 复用槽位）', () => {
  function Counter() {
    const [n, setN] = react.useState(0)
    return { n, inc: () => setN((x) => x + 1) }
  }
  assert.equal(react.render(Counter, {}).n, 0)
  react.render(Counter, {}).inc()
  assert.equal(react.render(Counter, {}).n, 1, '重渲染必须保留状态（退化会表现为「点了没反应」）')
})

test('useState：不同组件的槽位互相隔离', () => {
  function A() {
    return react.useState('a')[0]
  }
  function B() {
    return react.useState('b')[0]
  }
  assert.equal(react.render(A, {}), 'a')
  assert.equal(react.render(B, {}), 'b')
  assert.equal(react.render(A, {}), 'a', 'B 的渲染不得顶掉 A 的槽位（共享槽位是历史假红根因）')
})

test('useEffect：依赖数组浅比较（同依赖不重跑，变了才跑）', () => {
  let runs = 0
  function Effect({ v }) {
    react.useEffect(() => {
      runs += 1
    }, [v])
    return null
  }
  react.render(Effect, { v: 1 })
  assert.equal(runs, 1)
  react.render(Effect, { v: 1 })
  assert.equal(runs, 1, '同依赖不得重跑')
  react.render(Effect, { v: 2 })
  assert.equal(runs, 2, '依赖变化必须重跑')
})

test('renderFresh：每次都是新实例（展开元素树做报错定位时用）', () => {
  function Counter() {
    const [n, setN] = react.useState(0)
    return { n, inc: () => setN((x) => x + 1) }
  }
  react.renderFresh(Counter, {}).inc()
  assert.equal(react.renderFresh(Counter, {}).n, 0, 'renderFresh 不复用槽位')
})

test('reset：清空 hook 状态（用例之间隔离）', () => {
  function A() {
    return react.useState('a')[0]
  }
  assert.equal(react.render(A, {}), 'a')
  react.reset()
  function B() {
    return react.useState('b')[0]
  }
  assert.equal(react.render(B, {}), 'b')
})

test('useRef：跨渲染保持同一个 { current } 容器', () => {
  function Ref() {
    const box = react.useRef(0)
    return box
  }
  const first = react.render(Ref, {})
  first.current = 42
  assert.equal(react.render(Ref, {}).current, 42, 'ref 容器必须跨渲染保持')
})

test('官方组件库替身：Button / Input / Pill 渲染成语义化标签', () => {
  const ui = createUiPrimitivesStub()
  const button = ui.Button({ variant: 'primary', size: 'sm', children: '确定' })
  assert.equal(button.type, 'button')
  assert.equal(button.props.children, '确定')

  const input = ui.Input({ placeholder: 'x' })
  assert.equal(input.type, 'span')
  assert.equal(input.props.children.type, 'input')

  const pillButton = ui.Pill({ active: true, children: '标签', onClick: () => {} })
  assert.equal(pillButton.type, 'button', '有 onClick 的 Pill 是可点击元素')
  const pillSpan = ui.Pill({ active: false, children: '标签' })
  assert.equal(pillSpan.type, 'span', '无 onClick 的 Pill 是静态元素')
})
