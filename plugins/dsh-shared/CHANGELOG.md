# Changelog

本文件记录 dsh-shared 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.2.0] - 2026-12-13

### 变更

- feat(dsh-shared): rootContext 兼容 cordis 4.2 符号化根上下文

## [0.1.11] - 2026-12-04

### 变更

- chore(release): dsh-shared v0.1.10（自动 bump patch + CHANGELOG 生成）
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.1.10] - 2026-12-04

### 变更

- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.1.9] - 2026-12-04

### 变更

- **补多色图标与中文名称 / 中文介绍（库包不进插件列表，仅供生态统一）**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.1.8] - 2026-11-08

### 变更

- feat(dsh-my-memory): agent 自主维护的跨会话记忆（#502） (#504)
- fix(ci): 修好 mutation 沙箱导入与 qs 中等漏洞（两个长期红的 job） (#501)
- feat(md-render): 代码块行号切换; 任务列表/列表标记对齐原型
