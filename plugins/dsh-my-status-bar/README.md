# dsh-my-status-bar

> **DSH 状态栏插件**：在会话输入框下方的 composer dock 以单个胶囊显示 Git 分支与变更、CPU、会话时长，可选内存、时钟与连接状态；点击胶囊在触发上方展开详情弹层，在「设置 → 插件 → 状态栏」自定义显示项、顺序、刷新间隔、紧凑模式与离线保留策略。

[![npm](https://img.shields.io/npm/v/dsh-my-status-bar)](https://www.npmjs.com/package/dsh-my-status-bar)

| dock 胶囊与详情弹层 | 设置页 · 状态栏 | 离线态 |
| --- | --- | --- |
| ![状态栏：dock 胶囊与详情弹层](./assets/status-bar.png) | ![设置页：状态栏](./assets/settings.png) | ![离线态：保留最后数据与重连标注](./assets/offline.png) |

> 以上为真实宿主环境截图（隔离实例）：dock 胶囊与详情弹层、设置分区、断网时的离线保留与「离线 · 重连中」标注。

## 功能

- **dock 胶囊**：挂在宿主官方 `conversation.composer.dock` 列表席位（order 2，位于官方 activity / usage 之后），与官方统计胶囊同尺寸、同 token 皮肤；单胶囊分段读数（`·` 分隔），图标 14px。
- **默认显示项**：Git 分支与变更（如 `main · 3 变更`）、CPU、会话时长；可选内存、时钟、连接状态（默认关闭）。
- **完整 / 紧凑模式**：紧凑模式只保留图标与关键数字；视口 ≤390px 或 dock 容器宽度不足 420px 时自动切紧凑。
- **详情弹层**：点击胶囊展开统一详情弹层（CSS anchor 定位在触发上方 8px，Portal 到 body；Escape / 外部点击关闭）。分组展示 Git（仓库 / 分支 / 变更统计 / 变更文件）、系统（CPU / 内存 / 平台）、会话（时长 / 开始时间 / 会话 ID / 工作区）、连接与刷新（状态 / 最后更新 / 刷新间隔），底部「自定义显示…」直接打开本插件设置分区。
- **设置分区**：`settings.section` 注册「状态栏」（order 93）；显示项开关与 ↑↓ 排序、刷新间隔 2s / 5s / 10s / 30s、完整 / 紧凑、离线时保留最后数据、恢复默认；改动即时生效并自动保存，保存成功 / 失败有状态反馈。
- **断连与恢复**：请求失败保留最后数据（可配置是否保留）并标注「离线 · 重连中」或「离线 · 未保留数据」；监听 `online/offline`、`focus`、`pageshow`、`visibilitychange`（隐藏暂停轮询、可见立即刷新）与宿主 `connection.state / generation / connection/reset`；重连后立即刷新。
- **会话数据可信来源**：`sessionId` 传给插件 server，由 server 查宿主 `session.header`（live `ctx.sessions` / 冷 `sessionQuery` / `sessionPersistence`）取 `createdAt` 与会话 `cwd`；client 不传 cwd、不猜创建时间。

## 安装

```bash
# npm 安装（推荐）
dsh plugin --profile web add dsh-my-status-bar --trust-lockfile

# 本地 link（本仓库开发者）
git clone https://github.com/baosfeng/my-dsh-plugins.git
dsh plugin --profile web add link:<仓库路径>/plugins/dsh-my-status-bar
```

安装后浏览器硬刷新（Cmd/Ctrl+Shift+R）；server 端改动需重启 `dsh web` / 桌面应用。

## 配置

配置文件：`$DSH_HOME/my-status-bar/config.json`（目录 0700，原子写 tmp+rename）；缺失或损坏降级为默认值。

```jsonc
{
  "version": 1,
  "mode": "full",            // full | compact
  "pollMs": 5000,            // 2000 | 5000 | 10000 | 30000
  "keepLastWhileOffline": true,
  "items": [
    { "id": "git", "enabled": true },
    { "id": "cpu", "enabled": true },
    { "id": "session", "enabled": true },
    { "id": "memory", "enabled": false },
    { "id": "clock", "enabled": false },
    { "id": "connection", "enabled": false }
  ]
}
```

- `items` 顺序即显示顺序；未知 id 丢弃、缺省项补齐；`mode` / `pollMs` 越界回默认。
- 资源策略：无后台常驻定时器，快照全部请求驱动；git 结果按 cwd 缓存 3s、同 cwd in-flight 合并、最多 32 个 cwd；单次快照响应 <2KB（变更文件最多 8 条，展示前 5 条）。

## 接口

插件在 `/my-status-bar/api` 下提供路由（宿主默认 `auth: 'required'`，同源请求带 cookie，不匿名暴露会话数据）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/snapshot?sessionId=<id>` | 会话快照：`sampledAt` / `session{id,createdAt,cwd}` / `system{cpuPct,cpuCount,load1,memUsedPct,memUsedBytes,memTotalBytes,platform}` / `git` / `gitState`；非法 400、会话不存在 404 |
| GET | `/config` | 读取显示配置 |
| POST | `/config` `{ config: Partial<Config> }` | 校验合并并原子保存；非法 400 |

## 边界

- 会话开始时间只用宿主 `SessionHeader.createdAt`，工作目录只用 `SessionHeader.cwd`；查不到返回 404 `session-not-found`。
- Git 采集用 `execFile('git', [...], { shell: false, timeout: 1000/1500, maxBuffer }) `，非 git 仓库返回 `gitState: 'not-repo'`，超时 / 异常返回 `'error'`；`git` 为空且 `gitState` 说明原因。
- 「自定义显示…」通过宿主 `ctx.get('settingsNavigation', false)` 的 `open({ section: 'my-status-bar' })` 打开设置分区；该服务不可用时按钮不渲染（不留假按钮）。
- 当前快照不含变更文件的行增删（porcelain v2 无行数），面板只显示徽标与路径。

## 相关文档

→ [状态栏概述](../../docs/状态栏/概述.md)
