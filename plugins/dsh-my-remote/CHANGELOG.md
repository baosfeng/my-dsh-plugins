# Changelog

本文件记录 dsh-my-remote 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。

## [0.2.0] - 2026-11-01

### 新增

- 设置页（设置 → 插件 → 远程控制）：可视化编辑 `apiToken`（密码型，留空则不修改）/ `askTimeoutMs` / `approvalTimeoutMs` / `webhooks[]`（列表增删改），保存写回 profile 层 `cordis.patch.yml` 并立即生效（#385）。

### 变更
