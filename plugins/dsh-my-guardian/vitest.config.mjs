import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 宿主/依赖巡检的状态机与权限面（state / events /
// mount / api / startup-check / host-inventory / dep-version / dep-precheck）。
// index.js 是注册胶水，dep-hints 是文案，留在全局档。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      // P2 拆分后 server 端为多文件：只统计 server 子模块，排除浏览器端 client.js
      // （client 端由 test/client-contract.mjs 直接驱动产物断言，v8 无法统计
      //  __ModuleLoader__ bundle）。清单必须与 lib/ 下真实存在的 server 产物一致。
      include: [
        'lib/index.js',
        'lib/state.js',
        'lib/events.js',
        'lib/mount.js',
        'lib/api.js',
        'lib/dep-version.js',
        'lib/dep-precheck.js',
        'lib/dep-hints.js',
        'lib/startup-check.js',
        'lib/host-inventory.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{state,events,mount,api,dep-version,dep-precheck,startup-check,host-inventory}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
