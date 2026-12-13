# Changelog

本文件记录 dsh-my-observability 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.4.2] - 2026-12-13

### 变更

- fix(host-compat): client 设置分区改等 slots 服务就绪（0.3.0 首屏顺序）
- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.1] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.0] - 2026-11-01

### 移除

- **轨迹回放面板**（侧边栏页签 `dsh-my-observability:replay`）：时间轴、会话选择、类型过滤、关键词/时间范围过滤、导出 JSON·CSV、工具失败率统计，以及面板专属的 `src/client/parts/replay.ts` / `replay-ext.ts`、`src/audit-view.ts`（`lib/audit-view.js`）与其单测、`assets/replay-panel.png`、i18n 文案与样式。理由：与官方默认装载的 `@deepseek-ai/dsh-client-ui-trajectory`（按轮次事件记录表 + 时间概览 + 检查器）能力重叠。
- 随面板一并删除的重叠逻辑还包括：面板内的资源轮询（改由资源页签独立承担）。

### 变更（迁移）