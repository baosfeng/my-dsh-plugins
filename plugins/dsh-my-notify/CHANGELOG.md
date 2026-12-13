# Changelog

本文件记录 dsh-my-notify 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.4.6] - 2026-12-13

### 变更

- fix(dsh-my-notify): 设置分区改等 slots 服务就绪后再注册（0.3.0 首屏顺序）
- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.5] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.4.4] - 2026-11-08

### 新增

- feat(notify/server): 统一模板变量引擎（`{{namespace.var}}` 新语法 + `{var}` 旧语法单次扫描渲染，未识别占位符原样保留），命名空间 session / event / ask / tool / approval / tokens / notify 共 32 个变量，`GET /notify/api/variables` 返回变量目录
- feat(notify/server): 五类事件文案模板（`messages.end/ask/approval/subagentEnd/remote`），在 SSE 广播前渲染 title / note；空模板回退默认文案，远程触发显式 title / body 优先
- feat(notify/server): 飞书 interactive 卡片（schema 2.0 / 1.0，按事件配色、字段区、@ open_id / user_id、open_url 按钮、19.6KB UTF-8 截断 + 续行提示、元素上限 200）
- feat(notify/server): `POST /notify/api/preview` 返回 `{ card, text, vars }`，支持 kind / channel / sample / card 覆盖，供文案工作台五形态实时预览