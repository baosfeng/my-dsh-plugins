# dsh-my-status-bar

> **DSH 状态栏插件**：在会话输入框下方的 composer dock 显示多枚独立状态胶囊（Git 分支与变更、CPU、会话时长，可选内存、时钟、连接状态、磁盘、电池、网络速率）。每枚胶囊各自点击展开只含该项的详情面板；设置统一走宿主「设置 → 状态栏」分区，面板内不放置自定义按钮。

[![npm](https://img.shields.io/npm/v/dsh-my-status-bar)](https://www.npmjs.com/package/dsh-my-status-bar)

| 独立胶囊与面板 | 设置页 · 状态栏 | 刷新失败态 |
| --- | --- | --- |
| ![状态栏：独立胶囊与各自面板](./assets/status-bar.png) | ![设置页：状态栏](./assets/settings.png) | ![刷新失败态：保留最后数据与重试标注](./assets/offline.png) |

> 以上为真实宿主环境截图（隔离实例）：独立状态胶囊、设置分区、本地快照刷新失败时的数据保留与「刷新失败 · 重试中」标注。

## 功能

- **多枚独立胶囊**：在宿主官方 `conversation.composer.dock` 列表席位（order 2，位于官方 activity / usage 之后）渲染内部 `.stat-pills` 行（gap 12px），每个启用项一枚独立胶囊按钮（14px 图标 + 读数，与官方统计胶囊同尺寸同皮肤：padding 1px 8px、gap 6px、12/20px、radius `--dsw-radius-sm`）。
- **默认显示项**：Git（`main · 3 变更`）、CPU（`CPU 12%`）、会话（`12m`）；可选内存（`内存 41%`）、时钟（`22:51`）、连接（`在线`）、磁盘（`磁盘 59%`）、电池（`电池 80%` / `充电中 80%`）、网络（`↑ 12 KB/s · ↓ 34 KB/s`），默认关闭，在设置页开启。
- **各自面板**：每枚胶囊独立 `useDialog`，点击只在触发上方 8px 展开**仅含该项**的面板（CSS anchor + Portal 到 body；Escape / 外部 pointerdown/click 关闭；一次只开一个）；面板底部没有按钮。各面板内容：
  - **Git**：仓库、分支（领先/落后）、上游（如有）、变更统计（修改/新增/删除/未跟踪 + 暂存/未暂存）、最近提交（短 hash · 时间 · 主题）、前 5 条变更文件列表 +「还有 N 个文件」。
  - **系统（CPU）**：CPU 使用率、最近 1m/5m/15m 负载、最近 1 分钟 CPU 趋势迷你 sparkline 与峰值、核心数、CPU 型号、平台。
  - **会话**：会话时长、开始时间、会话 ID、工作区，以及宿主 `sessionStats` 投影（轮次与步骤、模型用时、工具调用用时、首 token 平均 TTFT、输出速度；投影不可用时省略这些行）。
  - **内存**：已用（字节 + %）、可用、总计、平台。
  - **时间（时钟）**：当前时间（含秒）、日期 + 星期、时区（含 UTC 偏移，`Intl.DateTimeFormat().resolvedOptions().timeZone` 不可用时显示 —）、已开机时长（如 `3d 4h`）。
  - **连接**：状态、最后更新、刷新间隔、请求延迟（client 记录的最近一次 fetch 往返 ms）、上次错误（无则 —）、数据来源（本地插件采集），刷新失败时附提示条。
  - **磁盘**：工作区所在卷的已用（字节 + %）、可用、总计、挂载点；`statfs` + `df -Pk`（macOS/Linux），不可用平台显示 —。
  - **电池**：电量、状态（充电中 / 放电中 / 已充满 / 已接电源 · 未充电）、剩余时间、电源来源；macOS `pmset -g batt`、Linux `/sys/class/power_supply/BAT0`，无电池设备显示 —。
  - **网络**：实时下行 / 上行速率（两次采样计数差值）、累计接收 / 发送、接口名；macOS `netstat -ibn`、Linux `/proc/net/dev`，首次采样速率为 —。
- **紧凑 / 窄屏**：每枚胶囊仍独立，只显示图标 + 关键数字（按原型紧凑读数）；视口 ≤390px 或 dock 容器宽度不足 420px 时自动切紧凑。
- **刷新失败态（不依赖公网在线）**：仅在本地快照连续刷新失败 ≥2 次时进入——数据胶囊保留最后数据（关闭「刷新失败时保留最后数据」时隐藏数据胶囊）；连接项启用时胶囊显示「刷新失败 · 重试中」/「刷新失败 · 未保留数据」；连接项关闭且刷新失败时自动在末尾临时补一枚「刷新失败 · 重试中」胶囊（恢复后隐藏，点击同样展开连接面板）。首次刷新失败不闪烁，`online/offline` 与宿主连接状态变化只触发一次立即刷新尝试。
- **设置分区**：`settings.section` 注册「状态栏」（order 93，入口：设置 → 状态栏）；显示项开关与 ↑↓ 排序、刷新间隔 2s / 5s / 10s / 30s、完整 / 紧凑、刷新失败时保留最后数据、恢复默认；预览值即各独立胶囊读数；改动即时生效并自动保存，保存成功 / 失败有状态反馈。
- **刷新失败与恢复**：本地快照连续失败 ≥2 次才进入「刷新失败 · 重试中」并保留最后数据，成功后清零恢复；首次失败保持前一次在线/数据状态不闪烁。监听 `online/offline`、`focus`、`pageshow`、`visibilitychange`（隐藏暂停轮询、可见立即刷新）与宿主 `connection.state / generation / connection/reset`，这些信号只触发一次立即刷新尝试（本地宿主可达即保持在线）。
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
    { "id": "connection", "enabled": false },
    { "id": "disk", "enabled": false },
    { "id": "battery", "enabled": false },
    { "id": "network", "enabled": false }
  ]
}
```

- `items` 顺序即胶囊显示顺序；未知 id 丢弃、缺省项补齐；`mode` / `pollMs` 越界回默认。
- 资源策略：无后台常驻定时器，快照全部请求驱动；git 结果按 cwd 缓存 3s、同 cwd in-flight 合并、最多 32 个 cwd；CPU 历史仅在 snapshot 请求时记录（最近 60s、最多 12 个整数点、内存有界）；disk 结果缓存 5s、battery 缓存 10s，系统探针 800ms 超时、失败降级 null；单次快照响应 <2KB（变更文件最多 8 条，面板展示前 5 条）。

## 接口

插件在 `/my-status-bar/api` 下提供路由（宿主默认 `auth: 'required'`，同源请求带 cookie，不匿名暴露会话数据）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/snapshot?sessionId=<id>` | 会话快照，见下方字段；非法 400、会话不存在 404 |
| GET | `/config` | 读取显示配置 |
| POST | `/config` `{ config: Partial<Config> }` | 校验合并并原子保存；非法 400 |

Snapshot 形状（保持 <2KB，新字段缺失时 client 优雅降级为 `—`）：

- `session`: `{ id, createdAt, cwd }`（来自宿主 `SessionHeader`）
- `system`: `{ cpuPct, cpuCount, load1, load5, load15, memUsedPct, memUsedBytes, memFreeBytes, memTotalBytes, platform, cpuModel, uptimeSec, cpuHistory }`；`cpuModel` ≤64 字符，`cpuHistory` 为最近 60s 的整数百分比（最多 12 点），Windows 的 0 负载归一为 null
- `git`: `null | { root, repo, branch, upstream, detached, ahead, behind, counts, files, lastCommit }`；`lastCommit` 为 `{ hash, time(epoch ms), subject(≤80 字符) } | null`，`git log` 失败不影响其它字段
- `gitState`: `'ok' | 'no-cwd' | 'not-repo' | 'error'`
- `disk`: `null | { usedPct, usedBytes, freeBytes, totalBytes, mount }`（会话 cwd 所在卷；无 cwd 时用 home 目录）
- `battery`: `null | { pct, state: 'charging' | 'discharging' | 'full' | 'ac' | 'unknown', remainingMin, source }`
- `network`: `null | { iface, rxBytes, txBytes, rxRateBps, txRateBps }`（首次采样速率为 null，之后按两次 snapshot 间隔计算）

## 边界

- 会话开始时间只用宿主 `SessionHeader.createdAt`，工作目录只用 `SessionHeader.cwd`；查不到返回 404 `session-not-found`。
- Git 采集用 `execFile('git', [...], { shell: false, timeout: 1000/1500, maxBuffer }) `，`git log` 使用 1000ms / 64KB 上限；非 git 仓库返回 `gitState: 'not-repo'`，超时 / 异常返回 `'error'`；`git` 为空且 `gitState` 说明原因。
- 设置入口统一为宿主「设置 → 状态栏」分区；面板内不提供「自定义显示…」按钮，也不渲染其它项分组。
- 当前快照不含变更文件的行增删（porcelain v2 无行数），Git 面板只显示徽标与路径，并显示「还有 N 个文件」计数。
- 会话面板的宿主统计来自 dock slot standard props 的 `useProjection('sessionStats')`；projection 不可用时省略这些行且不报错。
- 快照新增字段缺失时 client 归一化为空值 / `—` / 空数组，面板不抛错。
- 资源探针按平台降级：macOS 用 `pmset` / `netstat` / `statfs` / `df`，Linux 用 sysfs / `/proc/net/dev` / `statfs`；其他平台或探针失败返回 null（胶囊与面板显示 —），不影响其余字段。

## 相关文档

→ [状态栏概述](../../docs/状态栏/概述.md)
