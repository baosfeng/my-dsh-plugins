# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.1.0] - 2026-09-10

### Added

- 修复 OpenCode Go 网关 `400 MissingSessionID`：为走 `opencode` / `opencode-go` 路由的推理请求注入