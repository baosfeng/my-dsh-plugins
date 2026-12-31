import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档（同 dsh-my-skill-manager 样板）：全局 行 70 / 分支 60 / 函数 65；
// 核心 server 模块组（配置 / git 采集 / HTTP 路由 / 会话解析 / 系统采样）
// 行 88 / 分支 78 / 函数 85。index.js 是注册胶水，留在全局档；types.js 是纯类型
// 模块（无运行时语句），不纳入统计避免 0/0 拖低分母。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: ['lib/index.js', 'lib/server/{config,git,http,resources,session,system}.js'],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/server/{config,git,http,resources,session,system}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
