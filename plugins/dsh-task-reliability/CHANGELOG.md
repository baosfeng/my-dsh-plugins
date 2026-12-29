# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.16] - 2026-12-29

### 变更

- fix(rescue): 末行以 markdown 强调记号（`**` / `_` / `~~` / 反引号）收尾时先剥离再判半句，修复完整回复被误判截断并注入【回合输出未完成】的问题（issue #553）
- fix(rescue): 救场文案按实际命中分支区分（输出长度上限 / 异常中断 / 末行疑似未收句），不再把启发式判定统一说成 max-tokens（issue #553）

## [0.4.15] - 2026-12-27

### 变更

- fix(host-compat): 适配 DSH 0.4.0-rc.1——自动重试改用 `agent/request-finish`（旧 `agent/request-error` 已移除）；仅对 `reason.kind` 为 `error`/`aborted` 的失败尝试按 `reason.failure.code` 重试，正常完成委托 `next()`
- fix(routes): 常驻路由改动进程级注册表，修复 HMR 重载 duplicate prefix route

## [0.4.14] - 2026-12-13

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

## [0.4.13] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- docs: 6 个插件的 README 对齐当前实现
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.12] - 2026-11-08

### 变更
