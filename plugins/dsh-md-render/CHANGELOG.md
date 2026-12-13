# Changelog

本文件记录 dsh-md-render 的所有版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

> 公共 API 承诺面：`MarkdownView`（导出 / props / 自有 DOM 类名清单见 [README「公共 API 契约」](README.md)）；改类名清单 = 破坏性变更，须同步 README 与本文件。

## [0.8.2] - 2026-12-13

### 变更

- fix(host-compat): client 设置分区改等 slots 服务就绪（0.3.0 首屏顺序）
- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- docs: 合并概览、压缩模块文档、删除重复分篇
- docs: 文档精简与去重，原型过程稿归档
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.8.1] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.8.0] - 2026-11-01

### 性能

- perf(md-render): 改为**视口驱动的增量渲染**——扫描只登记候选，块进入视口（400px 预取）才渲染，未看到的块保持宿主原生形态；长会话不再对全部围栏块做全量重建
- perf(shared): 共享 DOM 扫描骨架的容器级兜底重扫按 250ms 合并；`data-streaming` 移除（流式结束）仍立即补扫，最终一致不退化