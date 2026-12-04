# Changelog

本文件记录 dsh-file-activity 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。


## [Unreleased]

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。

## [0.5.16] - 2026-11-08

### 变更

- feat(dsh-my-memory): agent 自主维护的跨会话记忆（#502） (#504)
- fix(ci): 修好 mutation 沙箱导入与 qs 中等漏洞（两个长期红的 job） (#501)
- refactor(md-render): 拆出 CodeHead/CodeBody 守住函数尺寸门禁