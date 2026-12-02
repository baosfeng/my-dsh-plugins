import { test } from 'vitest'
/**
 * 设置面板开关的 token 防复发护栏（issue #58 / PR #63）。
 *
 * 背景：`--dsw-alias-state-info-primary` 与 `--dsw-alias-state-danger-primary`
 * 在 DSH 主题（dsh-client-ui-theme）中**未定义**（只定义 business/error/
 * success/warn 四个 state token）；var() 无效会渲染成透明，PR #63 实测
 * data-on=true 时 background 为 rgba(0,0,0,0)。这是一个"改样式就静默坏掉
 * 且没人发现"的真实事故，因此保留这条静态护栏。
 *
 * 具体字号/颜色/位移等样式取值不再用正则镜像断言（A 类：改样式就红、
 * 抓不到真 bug），开关的可见行为由 client-render 的 DOM 断言覆盖。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'

/** Extract the STYLES template string from the client bundle source. */
function loadStyles() {
  const src = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  const m = src.match(/const STYLES = `([\s\S]*?)`\n/)
  assert.ok(m, 'STYLES template string must exist in client.js')
  return m[1]
}

/** STYLES with CSS comments stripped, so prose can't trip string asserts. */
const CSS = loadStyles().replace(/\/\*[\s\S]*?\*\//g, '')

test('no undefined state token sneaks into dtr styles (info/danger not in the DSH theme)', () => {
  // PR #63：未定义 token → var() 无效 → 透明。此处全量防复发。
  assert.ok(
    !CSS.includes('var(--dsw-alias-state-info-primary)'),
    'no undefined info-primary token allowed in dsh-task-reliability styles',
  )
  assert.ok(
    !CSS.includes('var(--dsw-alias-state-danger-primary)'),
    'no undefined danger-primary token allowed in dsh-task-reliability styles',
  )
})
