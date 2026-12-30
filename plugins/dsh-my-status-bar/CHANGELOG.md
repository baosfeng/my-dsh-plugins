# Changelog

## [0.1.0] - 2026-12-30

### 新增

- 新增 `dsh-my-status-bar` 插件：composer dock 状态栏胶囊（Git 分支与变更 / CPU / 会话时长 / 内存 / 时钟 / 连接状态）。
- 点击胶囊展开统一详情弹层（CSS anchor 定位、Portal 到 body、Escape / 外部点击关闭、离线态提示）。
- 设置分区「状态栏」：显示项开关与排序、刷新间隔、完整 / 紧凑模式、离线保留策略、恢复默认；改动即时生效并同步到 dock。
- Server：`/my-status-bar/api/{snapshot,config}` 路由（默认 required 鉴权）、宿主 `SessionHeader.createdAt/cwd` 解析、CPU/内存/git 采集与缓存、配置文件原子写。
- 断连恢复：`online/offline`、`focus`、`pageshow`、`visibilitychange`、宿主 `connection.state/generation/connection/reset`；失败保留最后数据并标注离线。
