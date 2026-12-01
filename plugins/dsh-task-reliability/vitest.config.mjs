// 质量门禁：vitest 覆盖率，只统计 server 端 lib 子模块
// （P2 拆分后为多文件；client.js 为浏览器端 __ModuleLoader__ 格式，排除）。
// 清单必须与 lib/ 下真实存在的 .js 产物一致（历史上曾引用已删除的 lib/fence.js，
// 导致覆盖率统计静默漏项——见 CHANGELOG 的 TS 迁移条目）。
//
// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 任务状态存储与上报（store / events / api）、
// 循环与重试（loop / repeat）、失败救援（rescue）、校验（verify）、命令执行与
// 事件发射（command / emit）、提问交互（ask）。index.js 是注册胶水，constants 是
// 常量表，util / text 是纯工具，留在全局档。
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/*.mjs'],
    exclude: ['**/node_modules/**'],
    // 本插件不继承根配置，需自行声明（issue #353）：真实落盘用例写 20000 条任务，
    // 多 agent 并行负载下极易顶穿 vitest 默认 5s。放宽的是框架停机保护，不是判据。
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // 测试通过 process.env.DSH_HOME 指向各用例的临时目录；文件并行会互相污染该
    // 全局环境变量，必须顺序执行测试文件。
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: [
        'lib/index.js',
        'lib/constants.js',
        'lib/util.js',
        'lib/text.js',
        'lib/repeat.js',
        'lib/loop.js',
        'lib/store.js',
        'lib/verify.js',
        'lib/events.js',
        'lib/rescue.js',
        'lib/api.js',
        'lib/ask.js',
        'lib/emit.js',
        'lib/command.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{util,text,repeat,loop,store,verify,events,rescue,api,ask,emit,command}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
