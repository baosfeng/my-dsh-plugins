import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    // test/state-file.mjs 与 test/log-sanitize.mjs 是辅助模块（无 test 用例），不作为测试文件收集
    exclude: [...(root.test.exclude ?? []), 'test/state-file.mjs', 'test/log-sanitize.mjs'],
    coverage: {
      ...root.test.coverage,
      // 覆盖范围 = server 端全部实现文件（排除 client.js / client.src.js 与 lib/parts/ 客户端片段，
      // 后者是 __ModuleLoader__ 拼接源，v8 统计不到）。
      // 改前只统计 lib/index.js（110 行注册胶水，100%），真实主流程（store / state / persist /
      // quota）完全在覆盖率门禁之外 —— 旧口径下「85% 覆盖」只说明胶水被 import 过。
      include: [
        'lib/index.js',
        'lib/cwd.js',
        'lib/api-route.js',
        'lib/bash-ops.js',
        'lib/bash-parse.js',
        'lib/media-route.js',
        'lib/observer.js',
        'lib/persist.js',
        'lib/quota.js',
        'lib/quota-trim.js',
        'lib/state.js',
        'lib/store.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        // 核心模块单独提档（glob 组按组内聚合判定）：文件/状态存储、配额与裁剪、
        // 事件观察、HTTP 路由（api / media）。index.js / cwd.js 是纯注册胶水与常量，
        // 留在全局档。
        'lib/{api-route,bash-ops,bash-parse,media-route,persist,quota,quota-trim,state,store}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
