import { defineConfig } from 'vitest/config'
import root from '../../vitest.config.mjs'

// client-only 插件：client 端为 __ModuleLoader__ 格式（eval 加载，
// v8 coverage 无法统计），由 text-fence-markdown / context-markdown /
// markdown-view-contract / client-render 断言 + Gherkin 场景覆盖；真实环境 /
// 浏览器功能级验证由用户本人人工自测（清单 verification/README.md），不在本仓
// 自动化；server 端（index.js + routes.js，配置 API）纳入覆盖率门禁。
//
// 阈值分两档（2026-12 改革）：全局 行 70 / 分支 60 / 函数 65，核心模块 glob 组
// 行 88 / 分支 78 / 函数 85。核心 = 配置模型 / 语言围栏索引 / 会话文本提取 /
// 资产与语言查询路由（宿主可见的 HTTP 面）。
export default defineConfig({
  ...root,
  test: {
    ...root.test,
    include: ['test/*.mjs'],
    coverage: {
      ...root.test.coverage,
      // 新增 host 模块一并纳入覆盖门禁（issue #466）：围栏语言索引 / 会话事件提取 /
      // langs 查询路由。client 半仍是 __ModuleLoader__ 片段（v8 统计不到），由
      // lang-probe.mjs 等断言 + Gherkin 场景覆盖。
      include: [
        'lib/index.js',
        'lib/config.js',
        'lib/prompt.js',
        'lib/routes/config.js',
        'lib/routes/assets.js',
        'lib/lang-index.js',
        'lib/routes/langs.js',
        'lib/session-text.js',
      ],
      thresholds: {
        lines: 70,
        branches: 60,
        functions: 65,
        'lib/{config,prompt,lang-index,session-text}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
        'lib/routes/{config,assets,langs}.js': {
          lines: 88,
          branches: 78,
          functions: 85,
        },
      },
    },
  },
})
