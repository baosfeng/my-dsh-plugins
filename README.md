# my-dsh-plugins

[![npm version](https://img.shields.io/npm/v/my-dsh-plugins.svg?style=flat-square)](https://www.npmjs.com/package/my-dsh-plugins)
[![CI](https://github.com/baosfeng/my-dsh-plugins/actions/workflows/ci.yml/badge.svg)](https://github.com/baosfeng/my-dsh-plugins/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/baosfeng/my-dsh-plugins/badge.svg?branch=main)](https://coveralls.io/github/baosfeng/my-dsh-plugins?branch=main)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D%2022-brightgreen.svg)](https://nodejs.org/)
[![CodeQL](https://github.com/baosfeng/my-dsh-plugins/actions/workflows/codeql.yml/badge.svg)](https://github.com/baosfeng/my-dsh-plugins/actions/workflows/codeql.yml)

**个人 DSH（DeepSeek Harness）插件集合仓库**：轻量多插件目录，每个插件位于 `plugins/<name>/`，自包含、可独立安装与发布。

<div align="center">
  <table>
    <tr>
      <td align="center" style="vertical-align:top"><img src="plugins/dsh-file-activity/assets/screenshot.png" width="230" alt="dsh-file-activity 文件活动侧边栏" /></td>
      <td align="center" style="vertical-align:top"><img src="plugins/dsh-my-notify/assets/notify-toast.png" width="230" alt="dsh-my-notify 通知提醒 toast" /></td>
      <td align="center" style="vertical-align:top"><img src="plugins/dsh-task-reliability/assets/screenshot-panel.png" width="230" alt="dsh-task-reliability 任务可靠性面板" /></td>
    </tr>
    <tr>
      <td align="center"><sub>dsh-file-activity</sub></td>
      <td align="center"><sub>dsh-my-notify</sub></td>
      <td align="center"><sub>dsh-task-reliability</sub></td>
    </tr>
  </table>
</div>

## 插件列表

| 插件                                                                               | 版本   | 简介                                                                                          |
| ---------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| [dsh-file-activity](plugins/dsh-file-activity/README.md)                           | 0.5.18 | 侧边栏文件活动页签：记录文件读取/新增/修改与统计，文件夹树形展示，点击浮窗预览                |
| [dsh-md-render](plugins/dsh-md-render/README.md)                                   | 0.8.2 | markdown 内容渲染增强：text 围栏块 / 上下文注入块 / mermaid 图表卡片 / 思考块默认展开 + 整段复制 |
| [dsh-my-notify](plugins/dsh-my-notify/README.md)                                   | 0.4.6 | 通知提醒：会话结束 / ask / 审批时浏览器通知 + 提示音，点击跳转；远程 hook 触发 + 出站 webhook |
| [dsh-my-remote](plugins/dsh-my-remote/README.md)                                   | 0.2.2 | 远程控制：ask / approval / 会话结束事件下行到手机或 IM，可远程回答、批准、查询、继续          |
| [dsh-my-guardian](plugins/dsh-my-guardian/README.md)                               | 0.4.15 | 插件治理：新装插件先进候选区逐个热挂载，失败自动隔离，一键安全模式 + 诊断面板                 |
| [dsh-task-reliability](plugins/dsh-task-reliability/README.md)                     | 0.4.16 | 任务可靠性：超时重试、未完成自动继续、完成度校验 agent、思考重复干预、重启恢复、自主决策      |
| [dsh-my-skill-manager](plugins/dsh-my-skill-manager/README.md)                     | 0.2.4 | Skill 管理：全量目录 + 全局/项目双作用域启停 + 搜索筛选排序 + 详情与 SKILL.md 预览 + 诊断     |
| [dsh-my-memory](plugins/dsh-my-memory/README.md)                                   | 0.7.2 | 记忆：全局记忆与「全局+本项目」agent 记忆每轮全量注入；面板管理 + 一个写入工具                  |
| [dsh-my-observability](plugins/dsh-my-observability/README.md)                     | 0.4.2 | 可观测性：事件审计与查询 API、资源看门狗面板、结构化 Git 类型化提交、提交前增量 diff 审查               |
| [dsh-my-context](plugins/dsh-my-context/README.md)                                 | 0.1.12 | 上下文透镜：token 用量与上下文构成可视化、KV 缓存命中率、每轮/每会话预算控制                  |
| [dsh-my-opencode-session-header](plugins/dsh-my-opencode-session-header/README.md) | 0.1.1 | OpenCode 会话头：为 opencode 路由注入按会话稳定的 `x-opencode-session` 头                     |
| [dsh-my-status-bar](plugins/dsh-my-status-bar/README.md)                           | 0.1.0 | 状态栏：composer dock 胶囊显示 git 分支/变更、CPU、会话时长、内存、时钟与连接状态，点击展开详情，设置页自定义 |
| [dsh-shared](plugins/dsh-shared/README.md)                                         | 0.2.0  | 共享工具包：多插件共用的 server 端工具（信任围栏 / HTTP JSON / 配置持久化 / 原子写）          |

## 🚀 快速开始

### 安装插件

```bash
dsh plugin --profile web add dsh-file-activity --trust-lockfile    # 单个
dsh plugin --profile web add dsh-shared dsh-md-render              # 多个
```

安装方式（npm / link / 手动）与各插件配置见 `plugins/<包名>/README.md`「安装」章节。

### 本地开发

```bash
git clone https://github.com/baosfeng/my-dsh-plugins.git && cd my-dsh-plugins
npm install
npm test          # 全量测试（CI 等价：npm run verify）
```

## 开发新插件

- **显示面（插件列表页的图标与介绍）**：宿主读 `package.json` 的 `icon`（SVG/PNG/JPEG/WebP，≤256 KiB）作卡片图标，读 `<包名>/locale/<语言>.json` 的 `meta.title` / `meta.description` 作本地化名称与介绍，因此新建插件要同时补 `icon.svg`、`locale/{zh,en}.json`、`exports` 的 `./locale/*.json` 与 `files` 白名单——图标用 `node scripts/plugin-icons.mjs` 统一生成（`--check` 校验，未登记的新插件直接报错），缺任一项 `check:pack-hygiene` 会失败。
- [skills/dsh-plugin-development/SKILL.md](skills/dsh-plugin-development/SKILL.md) — 插件形态、目录结构、开发/调试/发布。
- [skills/dsh-github-triage/SKILL.md](skills/dsh-github-triage/SKILL.md) — 把需求整理成规范 issue 提交到本仓库。
- 开发流程与门禁见 [docs/索引.md](docs/索引.md)；文档写法见 [docs/开发指南/文档规范.md](docs/开发指南/文档规范.md)。

## 发布约定

- **双通道**：GitHub Release（tag 触发打包）+ npm 官方 registry（[release.yml](.github/workflows/release.yml) 读 `NPM_TOKEN` 自动发布，未配置仅警告跳过）。
- **发版入口**：Actions → **Release (auto)** workflow，或 `node scripts/release.mjs <插件名> --bump patch --push`。
- tag 格式 `<包名>@v<版本>`；每个插件独立 semver 与 CHANGELOG。

## 🤝 贡献指南

问题与需求走 [issue 模板](https://github.com/baosfeng/my-dsh-plugins/issues/new/choose)；提交流程、开发规范与审查要求见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

每个插件各自携带 MIT LICENSE；仓库级文档默认 MIT。
