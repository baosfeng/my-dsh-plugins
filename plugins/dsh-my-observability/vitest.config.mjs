import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 审计/会话存储与持久化、事件路由与配置路由、
// AI 评审、git/diff 溯源、资源监控。index.js 是注册胶水，constants 是常量表。
// ⚠️ include 必须与 lib/ 下真实存在的产物一致：曾登记的 lib/fence.js 早已删除，
// v8 对不存在的 include 项**静默忽略**，等于覆盖率口径悄悄缺项。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/audit.js',
        'lib/store.js',
        'lib/store-persist.js',
        'lib/resource-monitor.js',
        'lib/resource-rules.js',
        'lib/git.js',
        'lib/diff.js',
        'lib/review.js',
        'lib/ai.js',
        'lib/routes.js',
        'lib/config-routes.js',
        'lib/constants.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{store,store-persist,audit,routes,config-routes,ai,git,diff,review,resource-monitor}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
