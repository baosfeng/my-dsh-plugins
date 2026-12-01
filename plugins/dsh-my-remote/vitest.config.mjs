import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 事件流 / 注册表 / 通道 / 命令执行 / HTTP 路由 /
// 设置持久化（settings-store / settings-yaml / settings-model）。index.js 是注册胶水。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    // 全局隔离 DSH_HOME（真实事故防复发）：首个用例之前就指向临时目录。
    setupFiles: ['./test/helpers/isolate-setup.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/events.js',
        'lib/registries.js',
        'lib/channels.js',
        'lib/commands.js',
        'lib/routes.js',
        // 设置页新增模块（issue #385）：不进 include 就等于新增代码在覆盖率门禁外。
        'lib/settings.js',
        'lib/settings-model.js',
        'lib/settings-store.js',
        'lib/settings-yaml.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{events,registries,channels,commands,routes,settings,settings-model,settings-store,settings-yaml}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
