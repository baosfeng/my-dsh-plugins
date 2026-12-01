import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。本插件 server 面整体都很薄，除 index.js（注册胶水）
// 外全部属核心：配置模型 / 会话取值 / 请求头改写（fetch-patch 是真正的改写点）。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/config.js',
        'lib/context.js',
        'lib/fetch-patch.js',
        'lib/headers.js',
        'lib/session-value.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{config,context,fetch-patch,headers,session-value}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
