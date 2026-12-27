# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.15] - 2026-12-27

### 变更

- fix(host-compat): 适配 DSH 0.4.0-rc.1——timer 服务键迁移到 `std:timer`（局部 inject 与读取兼容新键，旧宿主 `timer` 保留回退）
- chore(dsh-my-guardian): 已装宿主升 0.3.0-rc.4，更新 host-events 取证版本

## [0.4.14] - 2026-12-13

### 变更

- fix(dsh-my-guardian): 落盘等待上限提到 20000 轮，修复 CI 并发下的假红

## [0.4.13] - 2026-12-13

### 变更

- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.12] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.11] - 2026-11-29

### 变更

- chore(dsh-my-guardian): 参考源与已装宿主按 **0.2.2-rc.5** 重新取证事件契约 fixture（reference 125 / installed 53 个事件；0.2.1-rc.2 → 0.2.2-rc.5 只新增 19 个声明事件、无删除，`LISTENED_HOST_EVENTS` 与 hmr 降级 marker 仍在 `packages/boot/hmr/src/watch-config.ts` 逐字可取）
