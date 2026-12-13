/**
 * 防回归（0.3.0-rc.1 设置分区静默消失）：client apply 必须**等 slots 服务就绪**再注册，
 * 而不是首屏一次性取值 + 早退——后者会让提供者 fiber 尚未 active 时永久放弃注册，
 * 表现为设置导航里没有「记忆」分区且无任何报错。
 *
 * 覆盖三条契约：
 *  1. ctx 提供 inject 时，apply 必须以 ['slots'] 订阅并**不立即**注册（等回调）；
 *  2. 回调触发后才注册 settings.section 与 conversation.composer 两个扩展点；
 *  3. 回调拿到的 scope 取不到 slots（精简上下文 / 老宿主）时静默跳过，不抛错。
 *
 * 注意：其它 client 测试的桩 ctx **没有** inject 方法，走的是 `else mount(ctx)` 同步
 * 分支（行为与改造前一致），本文件是唯一覆盖 inject 等待分支的用例。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const BUNDLE_SOURCE = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

/** 加载一份产物并返回它的 exports.apply（每次全新 eval，模块级状态互不影响）。 */
function loadApply() {
  let registered = null
  global.window = {
    __ModuleLoader__: {
      load: (registration) => {
        registered = registration
      },
    },
    location: { href: 'http://127.0.0.1:3080/app', search: '' },
  }
  global.localStorage = { getItem: () => null }

  eval(BUNDLE_SOURCE)
  const react = {
    createElement: () => null,
    useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
    useEffect: () => {},
  }
  const exportsObj = registered.factory((spec) => {
    if (spec === 'react') return react
    if (spec === '@deepseek-ai/dsh-client-ui-primitives') return {}
    throw new Error('unexpected require: ' + spec)
  })
  return { exportsObj, registered }
}

/** 记录 inject 调用的 slots 服务桩。 */
function makeSlots() {
  const state = { injected: [], registered: [] }
  const slots = {
    inject: (name, register) => {
      state.injected.push(name)
      state.registered.push({ name, ...register() })
      return () => {}
    },
    register: (options, component) => ({ options, component }),
  }
  return { slots, state }
}

test('有 inject 时：先订阅 slots 依赖，服务就绪后才完成注册', () => {
  const { exportsObj } = loadApply()
  const { slots, state } = makeSlots()
  const injections = []
  const ctx = {
    effect: (fn) => fn(),
    get: (name, strict = true) => (name === 'slots' ? (strict ? undefined : slots) : undefined),
    inject: (deps, callback) => {
      injections.push({ deps, callback })
    },
  }
  exportsObj.apply(ctx)
  assert.equal(injections.length, 1, 'apply 应发起一次 cordis 局部注入')
  assert.deepEqual(injections[0].deps, ['slots'], '依赖声明必须恰好是 slots')
  assert.deepEqual(state.injected, [], '服务未就绪前不得注册（旧的早退实现会永久错过）')

  injections[0].callback(ctx)
  assert.deepEqual(state.injected, ['settings.section', 'conversation.composer'], '就绪后两个扩展点都注册')
})

test('回调 scope 取不到 slots：静默跳过，不抛错也不注册', () => {
  const { exportsObj } = loadApply()
  const injections = []
  const ctx = {
    effect: (fn) => fn(),
    get: () => undefined,
    inject: (deps, callback) => {
      injections.push({ deps, callback })
    },
  }
  exportsObj.apply(ctx)
  assert.doesNotThrow(() => injections[0].callback(ctx), '精简上下文缺 slots 时不得抛错')
})
test('无 inject 的桩 ctx：走同步兜底分支（既有测试依赖的路径）', () => {
  const { exportsObj } = loadApply()
  const { slots, state } = makeSlots()
  const ctx = {
    effect: (fn) => fn(),
    get: (name, strict = true) => (name === 'slots' ? (strict ? undefined : slots) : undefined),
  }
  exportsObj.apply(ctx)
  assert.deepEqual(state.injected, ['settings.section', 'conversation.composer'], '同步分支行为与改造前一致')
})

/**
 * 降级（docs/踩坑/宿主运行时陷阱.md:12）：局部 inject 回调内抛错会被宿主报成
 * 「fatal load failure」。注册失败只能降级为「没有面板」，绝不能让 client 半崩。
 */
test('slots 注册抛错：降级为无面板，不冒泡成 fatal', () => {
  const { exportsObj } = loadApply()
  const injections = []
  const ctx = {
    effect: (fn) => fn(),
    get: () => ({
      inject: () => {
        throw new Error('slot missing')
      },
      register: () => ({}),
    }),
    inject: (deps, callback) => {
      injections.push({ deps, callback })
    },
  }
  exportsObj.apply(ctx)
  assert.doesNotThrow(() => injections[0].callback(ctx), '注册异常不得冒泡成 fatal load failure')
})
