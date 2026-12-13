# Changelog

## [0.2.4] - 2026-12-13

### 变更

- fix(host-compat): client 设置分区改等 slots 服务就绪（0.3.0 首屏顺序）
- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.2.3] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.2.2] - 2026-11-29

### 修复

- fix(skill-manager): 扫描诊断不再把 skills 根目录下的说明性 `.md`（`README.md` / `AGENTS.md` 等）报成 `missing-frontmatter` 异常。这类文件缺 frontmatter 是常态，宿主解析失败也只是静默跳过；文件形态的「缺 frontmatter」改为静默跳过，目录形态（`<name>/SKILL.md`）仍照常报异常。本仓 `skills/README.md` 就是这类噪音。
- fix(skill-manager): 详情预览不再拒绝**根内条目指向根外的软链**。宿主的 filesystem provider 本身跟随软链发现 skill，`~/.agents/skills/<name> -> ~/Documents/skills/<name>` 是实际使用的全局布局；旧实现要求 realpath 落在根目录内，导致这类 skill 在面板里点开就报 `resolves outside the allowed roots`（本次实测 18 个用户 skill 里 15 个受影响）。新判据只要求解析结果仍是该条目的正文文件（`SKILL.md`／`<name>.md`），`SKILL.md` 被指向其它文件时仍按 forbidden 拒绝。

## [0.2.1] - 2026-11-01

### 修复