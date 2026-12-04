# dsh-my-observability

[![插件生态](https://img.shields.io/badge/插件生态-topic%20dsh-4d6bfe)](https://github.com/topics/dsh)

<div align="center">
  <img alt="Git 工具面板：仓库状态 / 差异 / 提交前审查 / 类型化提交" src="https://unpkg.com/dsh-my-observability/assets/git-panel.png" width="640" />
  <br/>
  <img alt="设置页配置面板（设置 → 插件 → 可观测性）：AI 审查增强开关 + AI 审查超时" src="https://unpkg.com/dsh-my-observability/assets/settings-panel.png" width="640" />
</div>

**dsh-my-observability**：DSH 可观测性 + Git 工程工具插件——**事件审计**记录 agent 的每一次行为（状态变化 / 模型流 / 工具调用与结果）并跨会话持久化、经 API 查询；**资源监控面板**展示审计文件写入速率与本进程资源（资源看门狗的可视面）；**结构化 Git 工具**提供 Conventional Commits 类型化提交；**增量 diff 审查**在提交前用规则引擎（可选 AI 增强）检查调试残留、密钥泄露等问题。

## 功能

- **事件审计**：只读观察并记录 `agent/status`（状态变化 + 顶层/子代理标记）、`llm/stream`（流开始/结束/错误 + chunk 与耗时统计，透传全部 chunk）、`tools/pre-execute`（工具名 + 参数摘要）、`tools/execute`（成功/失败 + 耗时）；另采集 `session/event` 的真实用户消息（`user_message`，会话可读标题来源）与 5 个结构化插件事件（任务可靠性的干预 / ask 决策 / 救场 / 校验 / 恢复 → `plugin_event`，带 `error` 时记 `plugin_error`）；waterfall 事件一律透传 `next()`，绝不改变工具/模型流程。
- **持久化与上限**：按会话分桶增量追加到 `$DSH_HOME/observability/audit.jsonl`（未设 `DSH_HOME` 时 `~/.dsh/observability/audit.jsonl`；防抖批量 flush + 追加行数达阈值时原子 compact），旧格式 `audit.json` 自动迁移为 `.migrated` 备份，重启后完整恢复；每会话上限 2000 条、全局 20000 条，超出淘汰最旧事件。
- **审计查询 API**（前缀 `/observability/api`）：`GET /sessions`（会话列表 + 可读标题 + 事件数）、`GET /events?sessionId=&type=&limit=`（时间轴正序，`limit` 取最近 N 条；`sessionId=*` 为跨会话）、`GET /status`、`GET /errors`、`GET /plugin-status`（按插件清单逐个查询 `plugin:status-query`，3s 未响应标 `timeout`、无匹配标 `no-response`）、`GET /resources`。
- **资源监控面板**：侧边栏「资源监控」页签（id `dsh-my-observability:resources`，指南页 order 40）展示审计文件大小、写入速率、本进程 CPU/内存与告警列表（面板可见时 15s 轮询 `/resources`，隐藏暂停；服务端每 15s 采样一次，历史保留 60 个样本）。写放大或关键阈值连续 3 次超限时看门狗自动暂停落盘（事件仍入内存，有界不丢），连续 3 次回落自动恢复，附日志告警与 API `degraded` 标记；CPU/内存超限只告警不降级。
- **结构化 Git 工具**：侧边栏「Git 工具」页签（id `dsh-my-observability:git`，order 41），输入仓库路径（localStorage 记住）查看分支与暂存/未暂存计数、工作区/暂存区差异，按 `<type>(<scope>): <description>` 生成类型化提交（`feat` / `fix` / `docs` / `style` / `refactor` / `test` / `chore`）；服务端 `execFile` 执行 git，不经 shell，路径先经 `git rev-parse` 校验。
- **增量 diff 审查**：「提交前审查」对增量 diff 跑确定性规则引擎——error：密钥/凭据硬编码、合并冲突标记；warning：调试残留（console/debugger/print）、单文件变更 > 300 行、二进制文件变更；info：TODO/FIXME/HACK 标记、行尾空格、有源码变更但无测试变更。

## 从 0.3.x 升级：轨迹回放面板已移除

「轨迹回放」侧边栏面板（时间轴 + 会话选择 + 类型过滤 + 搜索/导出/统计）与官方 UI 插件 **`@deepseek-ai/dsh-client-ui-trajectory`** 重叠——官方自 DSH 0.1.7-rc.2 起默认装载它，提供按轮次的事件记录表、交互式时间概览与记录检查器（token 用量 / 耗时 / 输入输出）。因此本插件删除了该面板，**跨会话持久化的审计数据与查询 API 全部保留**：

| 原来 | 现在 |
| ---- | ---- |
| 侧边栏「轨迹回放」时间轴（agent 状态 / 模型流 / 工具调用） | 对话视图环里的官方 **Trajectory** 页签（默认装载，无需安装） |
| 「轨迹回放」页签顶部的资源区块 | 侧边栏「**资源监控**」页签（同一位置，order 40） |
| 面板内的搜索 / 时间范围 / 导出 JSON·CSV / 工具失败率统计 | 无界面替代：改用 `/observability/api/events` 查询后自行处理（跨会话用 `sessionId=*`） |

同时删除：`lib/audit-view.js`（面板的过滤/导出/统计纯函数）及其单测、`assets/replay-panel.png`、面板专属 i18n 文案与样式。

## 安装

> 🎨 **插件列表页显示**：本插件在 **设置 → 插件** 列表里带多色图标、中文名称与中文介绍（`package.json` 的 `icon` + `locale/{zh,en}.json`，宿主据此渲染）。

> 💡 **npm 安装（普通用户推荐）**：`dsh plugin --profile web add dsh-my-observability --trust-lockfile`——无需克隆本仓库；link 方式供本仓库开发者使用。

```bash
git clone https://github.com/baosfeng/my-dsh-plugins.git
dsh plugin --profile web add link:<仓库路径>/plugins/dsh-my-observability
```

server 端改动需重启 `dsh web`；client 端改动硬刷新浏览器（Cmd/Ctrl+Shift+R）即可。

## 配置

插件行 `config` 字段，均可选：

| 配置键                 | 默认值        | 作用                                                                   |
| ---------------------- | ------------- | ---------------------------------------------------------------------- |
| `aiReview`             | `true`        | 增量 diff 审查启用 AI 增强（agents 服务不可用时自动降级）              |
| `aiTimeoutMs`          | `60000`       | AI 审查超时（毫秒）                                                    |
| `aiProvider`           | 宿主默认      | AI 审查 agent 的 provider                                              |
| `aiModel`              | 宿主默认      | AI 审查 agent 的 model                                                 |
| `aiCwd`                | 宿主默认      | AI 审查 agent 的工作目录                                               |
| `resourceIntervalMs`   | `15000`       | 资源采样间隔（毫秒），非法/非正回退默认                                |
| `resourceLimits`       | 见下          | 资源阈值覆盖（对象，与默认值合并）                                     |

`resourceLimits` 可覆盖的键与默认值：`writeRateBytesPerHour`（50 MB/小时）、`fileBytes`（50 MB）、`cpuPercent`（10）、`memoryBytes`（500 MB）。关键阈值只有写入速率与文件大小会触发降级，CPU/内存超限只进告警列表。

`aiReview` 与 `aiTimeoutMs` 可在 **设置 → 插件 → 可观测性** 里可视化编辑（对应该页签的 `GET` / `PUT /observability/api/config` 端点）：保存即写回 profile 层 `cordis.patch.yml` 的插件行（行 id `observability`，其余手写键原样保留），DSH 热重载后立即生效，无需重启。其余字段仍按上表在 `cordis.patch.yml` 手写；非法值不会写坏配置（`aiReview` 非布尔忽略，`aiTimeoutMs` 非正/非有限回退 60000）。

## 限制与说明

- **Git 工具作用于本机仓库**：仓库路径由你在面板输入（localStorage 记住），仅本机可访问（loopback 围栏）。
- **AI 审查是增强不是门禁**：agents 服务不可用或超时/解析失败时自动降级为纯规则引擎结果。
- **审计有上限**：每会话 2000 条 / 全局 20000 条，超出自动淘汰最旧事件。

## 相关文档

→ [可观测性模块文档](../../docs/可观测性/概述.md) · [CHANGELOG](CHANGELOG.md)