# Changelog

## [0.1.0] - 2026-12-30

### 新增

- 新增 `dsh-my-status-bar` 插件：composer dock 多枚独立状态胶囊（Git 分支与变更 / CPU / 会话时长 / 内存 / 时钟 / 连接状态），每枚胶囊各自点击展开只含该项的面板；面板底部无按钮，设置走宿主「设置 → 状态栏」分区。
- 面板内容：Git（仓库/分支/上游/变更统计含暂存未暂存/最近提交/前 5 条变更文件 + 还有 N 个文件）、系统（CPU 使用率/1m·5m·15m 负载/CPU 趋势 sparkline 与峰值/核心数/CPU 型号/平台）、会话（时长/开始时间/会话 ID/工作区 + 宿主 `sessionStats` 的轮次步骤/模型用时/工具用时/TTFT/输出速度）、内存（已用/可用/总计/平台）、时间（日期/时区/当前时间/已开机时长）、连接（状态/最后更新/刷新间隔/请求延迟/上次错误/数据来源 + 离线提示条）。
- 设置分区「状态栏」：显示项开关与排序、刷新间隔、完整 / 紧凑模式、离线保留策略、恢复默认；预览值即独立胶囊读数；改动即时生效并同步到 dock。
- Server：`/my-status-bar/api/{snapshot,config}` 路由（默认 required 鉴权）、宿主 `SessionHeader.createdAt/cwd` 解析、CPU/内存/git 采集与缓存、配置文件原子写；Snapshot 扩展 `system.{cpuModel,load5,load15,memFreeBytes,uptimeSec,cpuHistory}` 与 `git.{upstream,lastCommit}`（响应仍 <2KB，新字段缺失时 client 优雅降级）。
- 断连恢复：`online/offline`、`focus`、`pageshow`、`visibilitychange`、宿主 `connection.state/generation/connection/reset`；数据胶囊保留最后数据并标注离线，连接项关闭且离线时自动临时补离线胶囊。
