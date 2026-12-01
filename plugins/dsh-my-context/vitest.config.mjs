import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 上下文计量的持久化与状态（store / persist /
// state）、事件流（events）与 HTTP 路由。meter / budget / overflow 是纯计算，
// constants 是常量表，留在全局档。
// ⚠️ include 必须与 lib/ 下真实存在的产物一致：曾登记的 lib/fence.js 早已删除，
// v8 对不存在的 include 项**静默忽略**（不报错、不计数），等于覆盖率口径悄悄缺项。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/constants.js',
        'lib/meter.js',
        'lib/state.js',
        'lib/store.js',
        'lib/persist.js',
        'lib/budget.js',
        'lib/overflow.js',
        'lib/events.js',
        'lib/routes.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{store,persist,state,events,routes}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
