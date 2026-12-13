import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// dsh-shared — 纯 server 端工具包：覆盖率统计 lib/ 下全部实现文件
// （lib/index.js 为纯 re-export 入口，v8 coverage 无法统计）。
//
// 阈值分两档：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 持久化与有界容器（persist / jsonl / bounded）、
// 调度器、资源护栏（resource-guard / resource-rules）、配置落盘（config-store）、
// 权限围栏（fence）——它们被所有插件复用，退化一次全身炸。
// http / project / async 是薄封装，留在全局档。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/fence.js',
        'lib/http.js',
        'lib/config-store.js',
        'lib/project.js',
        'lib/async.js',
        'lib/persist.js',
        'lib/jsonl.js',
        'lib/bounded.js',
        'lib/scheduler.js',
        'lib/resource-guard.js',
        'lib/resource-rules.js',
        'lib/resident.js',
        // lib/resource-guard-types.js 是纯类型模块（编译产物为空），不计入覆盖率
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{fence,config-store,persist,jsonl,bounded,scheduler,resource-guard,resource-rules}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
