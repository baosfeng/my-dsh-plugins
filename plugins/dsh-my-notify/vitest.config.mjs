import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 投递主流程（模板渲染 / 卡片组装 / 渠道配置 /
// webhook 推送）、HTTP 路由、会话事件与监听。index.js 是注册胶水，defaults 是默认值表，
// token-meter 是薄计量，留在全局档。
//
// 覆盖范围 = server 端全部实现文件。改前只统计 lib/index.js + lib/routes.js，
// 投递主流程另有 20 个 server 模块**完全在门禁之外**（同一个 include 空洞：
// 门禁看着绿，被统计的只有 2 个文件）。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/routes.js',
        'lib/listeners.js',
        'lib/notice.js',
        'lib/session.js',
        'lib/token-meter.js',
        'lib/webhook-store.js',
        'lib/notify-config-route.js',
        'lib/notify-preview-route.js',
        'lib/notify-trigger-route.js',
        'lib/notify/card.js',
        'lib/notify/channels.js',
        'lib/notify/config.js',
        'lib/notify/defaults.js',
        'lib/notify/template.js',
        'lib/notify/vars.js',
        'lib/webhook/adapters.js',
        'lib/webhook/pusher.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{routes,listeners,session,webhook-store,notify-config-route,notify-preview-route,notify-trigger-route}.js':
          {
            lines: 88,
            branches: 78,
            functions: 85,
          },
        'lib/notify/{card,channels,config,template,vars}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
        'lib/webhook/{adapters,pusher}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
