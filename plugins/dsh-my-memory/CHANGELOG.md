# Changelog

## [0.7.2] - 2026-12-20

### 修复

- fix(dsh-my-memory): 修复全新 DSH_HOME 首启竞态——提示词种子迁移/首读是异步的，首次系统提示词组装会在内核创建前同步调用 `list()` 抛 `Cannot read properties of undefined (reading 'list')`；`apply` 现等待 prompt store 就绪，`list()` 就绪前返回 `[]`
- fix(dsh-my-memory): 五个 system prompt section 传入中文 replacement 前言，覆盖宿主默认英文模板（`The following replaces...`）
- fix(dsh-my-memory): 全局记忆与 agent 记忆按会话首次组装冻结快照并落盘；记忆写入不再向进行中的会话追加 system 提示词更新，重启/续跑同一会话也不重读，新会话才读取新内容
- fix(dsh-my-memory): 撤回语言锚点每步重申——真实会话 201 次锚点更新期间 97% 的 reasoning 仍为英文，单会话还累积约 24 万字符重复文本；锚点改回恒定文本，只在会话首次组装注入一次
- fix(dsh-my-memory): 语言锚点改为静态首尾双注入（前置 -1200 + 后置 10230，同一份正文）；1214 真实子会话位置实验：仅末尾 mean 汉字占比 0.13（1/4 会话全中文）、仅最前 0.34（1/4）、首尾各一份 0.71（4/4，10/10 条 reasoning ≥0.5）
- fix(dsh-my-memory): agent 记忆注入缓存按项目前缀分键，错误回退也按 cwd 隔离；修复同一秒内其它项目更新记忆时把别项目记忆注给当前会话

### 变更

- fix(dsh-my-memory): 降低会话快照冻结圈复杂度并移除 3 条已达标尺寸基线
- fix(dsh-my-memory): 系统提示词更新前言中文化，覆盖宿主英文模板
- fix(dsh-my-memory): 会话快照落盘，续跑不再重新广播记忆
- fix(dsh-my-memory): 语言锚点每步重申，修复 1214 长会话切回英文

## [0.7.1] - 2026-12-13

### 变更

- fix(host-compat): client 设置分区改等 slots 服务就绪（0.3.0 首屏顺序）
- fix(host-compat): 适配 DSH 0.3.0-rc.1（设置席位 / 常驻 root / 路由鉴权）
- fix(dsh-my-memory): lib 产物按 tsc 输出重建，修复产物同源检查
- feat(dsh-my-memory): 语言锚点独立成段排到系统提示词最末，PTC 自救段随之后移

## [0.7.0] - 2026-12-05

### 变更

- fix(dsh-my-memory): 全局提示词与 PTC 段提到 system prompt 最前
- chore(release): bump 12 个插件 patch 版本（icon + locale 批次）
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- refactor(dsh-my-memory): 全局提示词与 PTC 段提到插件段最前
- refactor(dsh-my-memory): 提示词段提到 PTC 段之前，恒定段聚在缓存断点前
- refactor(dsh-my-memory): 精简 PTC 重复声明提示正文 2432 → 571 字节
- feat(dsh-my-memory): 仅在 PTC 保留状态模式注入「重复声明自救」提示
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.6.2] - 2026-12-04

### 变更

- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- feat(icons): 插件图标改为多色方案（对齐官方 dsh-context 造型）
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- feat: 插件补 icon + locale，插件列表页显示图标与中文介绍
- refactor(dsh-my-memory): 全局提示词与 PTC 段提到插件段最前
- refactor(dsh-my-memory): 提示词段提到 PTC 段之前，恒定段聚在缓存断点前
- refactor(dsh-my-memory): 精简 PTC 重复声明提示正文 2432 → 571 字节
- feat(dsh-my-memory): 仅在 PTC 保留状态模式注入「重复声明自救」提示
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.6.1] - 2026-12-04

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。
- docs: 12 个插件补齐 icon + locale 的 README 与 CHANGELOG
- fix(pack): files 里的 locale 用目录而非 glob，并加显示面门禁
- refactor(dsh-my-memory): 全局提示词与 PTC 段提到插件段最前
- refactor(dsh-my-memory): 提示词段提到 PTC 段之前，恒定段聚在缓存断点前
- refactor(dsh-my-memory): 精简 PTC 重复声明提示正文 2432 → 571 字节
- feat(dsh-my-memory): 仅在 PTC 保留状态模式注入「重复声明自救」提示
- test: 清理无效测试——空测试体改真用例 + 删 84 条源码文本镜像断言 (#537)

## [0.6.0] - 2026-12-03

### 新功能

- **PTC 保留状态模式下自动注入「变量重复声明自救」提示**（section `dsh-my-memory:ptc-declaration`，order 10202）。
  - 背景：`persistent-in-memory`（或 `vm-script` + `scriptPersistence: true`）下，一个 Agent 的全部 `run_code` 共用同一个 REPL / VM context，顶层 `let` / `const` / `class` **跨调用永久保留**，第二次同名即 `SyntaxError`。而词法绑定不出现在 `globalThis`，模型看不到已用名字清单，此前只能靠随机后缀硬扛。
  - 判据只看 `ptcRuntime.retainsState`，且每次组装实时读取；`per-call`、`vm-script + scriptPersistence: false` 与非 PTC 部署一律返回空串，渲染器丢弃该段，**零字节成本**。
  - 正文刻意压到 **571 字节**（单测钉住 900 字节上限防反弹）：说清「声明跨调用保留、且报错的程序已经把名字留下」，给一条可直接抄的块作用域模板、两条退路（`await (async () => ...)()` 取返回值、`var` 重声明），并点名 `void` / `delete` 这两个放不掉名字的死路。
  - 注册失败降级为 warn，绝不打断 `apply` 拖垮记忆能力。
  - 排位紧跟全局提示词段（10202），在两个记忆段（10210 / 10220）之前：正文恒定不随用户数据变，改动记忆不会冲掉它的缓存前缀。