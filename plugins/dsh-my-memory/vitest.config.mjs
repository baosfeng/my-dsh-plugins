import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// 阈值分两档：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 记忆落盘/恢复（store）、写入与删除工具
// （tool / write-tools / delete-tool）、保存策略（save-policy）、HTTP 路由、
// agent 记忆的索引与工具面。index.js 是注册胶水，scoring / text / prompt 是
// 纯文本装配，留在全局档。
// ⚠️ include 必须与 lib/ 下真实存在的产物一致：曾登记的 lib/fence.js、lib/http.js
// 早已删除，v8 对不存在的 include 项**静默忽略**，等于覆盖率口径悄悄缺项。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      include: [
        'lib/index.js',
        'lib/store.js',
        'lib/api-route.js',
        'lib/memory-text.js',
        'lib/memory-scoring.js',
        'lib/prompt.js',
        'lib/session-snapshot.js',
        'lib/save-policy.js',
        'lib/tool.js',
        'lib/write-tools.js',
        'lib/delete-tool.js',
        'lib/prompts-store.js',
        'lib/ptc-declaration.js',
        'lib/prompts-route.js',
        'lib/agent-memory/index-store.js',
        'lib/agent-memory/paths.js',
        'lib/agent-memory/prompt.js',
        'lib/agent-memory/store.js',
        'lib/agent-memory/tools.js',
        'lib/agent-memory/route.js',
        'lib/agent-memory/promote.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{store,api-route,save-policy,tool,write-tools,delete-tool,prompts-store,prompts-route}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
        'lib/agent-memory/{index-store,store,tools,route,promote}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
