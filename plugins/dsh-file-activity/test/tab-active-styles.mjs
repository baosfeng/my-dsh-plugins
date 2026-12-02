import { test } from 'vitest'
/**
 * 侧边栏页签样式的工程约束防复发（issues #25 / #60）。
 *
 * 背景：issue #25 曾用全局子串选择器 `[class*="tab"][class*="tabActive"]` 给页签
 * 选中态注入品牌蓝，误伤了宿主对话/工作区 tab（issue #60）。#60 决定移除该覆盖，
 * issue #187 批 2 进一步规定本插件不再覆盖页签样式。
 *
 * 保留的只有一条**真实事故**护栏：样式表里不得出现 `!important`（#25 的工程约束
 * ——覆盖一律靠选择器结构，不靠 `!important` 暴力压制，否则宿主改版后无法收敛）。
 * 具体 CSS 规则/配色不再做文本镜像断言（A 类：改样式就红、抓不到真 bug）。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'

/** Eval the styles part source in a factory scope and return STYLES. */
function loadStyles() {
  const src = fs.readFileSync(new URL('../lib/parts/styles.part.js', import.meta.url), 'utf8')
  const factory = new Function(`${src}\nreturn { STYLES }`)
  return factory().STYLES
}

const STYLES = loadStyles()

/** STYLES with CSS comments stripped, so prose can't trip string asserts. */
const CSS = STYLES.replace(/\/\*[\s\S]*?\*\//g, '')

test('no !important in the stylesheet (issue #25 engineering constraint)', () => {
  assert.ok(!CSS.includes('!important'), 'no !important in file-activity styles')
})
