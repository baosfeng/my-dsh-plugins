import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 技能目录扫描 / 配置落盘 / 详情与诊断 / 启停 /
// HTTP 路由 / 用量统计。index.js 是注册胶水，types.js 是纯类型模块（无运行时语句，
// 不纳入统计——避免 0/0 拖低分母）。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/server/catalog.js',
        'lib/server/config-store.js',
        'lib/server/detail.js',
        'lib/server/diagnostics.js',
        'lib/server/disabler.js',
        'lib/server/http.js',
        'lib/server/usage.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/server/{catalog,config-store,detail,diagnostics,disabler,http,usage}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
