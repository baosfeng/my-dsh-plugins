/**
 * 自研**视觉语言**静态断言（重构 v2）—— 用户口径（最高优先级）：「全部使用我们自己的，外观也是」。
 *
 * 只钉两类「改样式不容易误伤、改坏了是真事故」的约束：
 *   · 颜色纪律：只取宿主语义变量 / color-mix 派生，不写裸十六进制、不用官方 shiki 调色板；
 *   · 无障碍与状态语言：自有控件都有可见 focus 环，开关状态走 aria。
 * 具体字号 / 圆角 / 间距取值不再逐条镜像源码文本（那类断言改样式就红，抓不到真 bug）。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const read = (name) => readFileSync(join(HERE, '..', 'src', 'client', 'parts', name), 'utf8')
const FILES = ['styles-base.ts', 'styles-markdown.ts', 'styles-code.ts', 'styles-mermaid.ts', 'styles-settings.ts']
const strip = (source) => source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
const CSS = FILES.map((name) => ({ name, css: strip(read(name)) }))
const ALL = CSS.map((entry) => entry.css).join('\n')

test('外观取色只走宿主语义变量：无裸十六进制 / 无官方 shiki 调色板', () => {
  for (const { name, css } of CSS) {
    const hex = [...css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0])
    assert.deepEqual(hex, [], name + ': 不得硬编码十六进制色值')
    assert.equal(css.includes('--shiki-token-'), false, name + ': 不用官方 shiki 调色板')
  }
  assert.ok(ALL.includes('color-mix(in srgb,'), '透明度 / 派生色用 color-mix 由宿主色算出来')
  assert.ok(ALL.includes('var(--dsw-alias-'), '颜色取宿主 --dsw-alias-* 语义变量')
})

test('无障碍：自有控件都有可见 focus 环（宿主指针模态下官方描边会被抹掉）', () => {
  for (const selector of [
    ':is(.mdr-btn,.mdr-icon-btn,.mdr-seg-btn,.mdr-switch):focus-visible',
    '.mdr-fence-action:focus-visible',
    '.mdr-fence-copy:focus-visible',
    '.mdr-md-copy:focus-visible',
    '.mdr-rm-btn:focus-visible',
  ]) {
    assert.ok(ALL.includes(selector), '缺少 focus 可见样式：' + selector)
  }
  assert.ok(ALL.includes('--mdr-focus-ring'), '焦点语言统一为强调色光晕')
})

test('开关状态走 aria-checked（不靠 class 表达选中态）', () => {
  assert.ok(ALL.includes("aria-checked='true'") || ALL.includes('aria-checked="true"'), '开关状态走 aria-checked')
})
