# Changelog

## [Unreleased]

### 变更

- **插件列表页改为显示多色图标与中文名称 / 中文介绍**：新增 `icon.svg` 与 `locale/{zh,en}.json`，并在 `package.json` 声明 `icon`、`exports["./locale/*.json"]` 与 `files` —— 宿主按这两者渲染插件列表的图标与本地化名称 / 介绍（此前列表里只有包名与英文描述）。图标为透明底多色实心符号，配色对齐官方 `dsh-context`（外框 + 内部彩色内容块），30px 行尺寸下仍可辨识。

## [0.6.0] - 2026-12-03

### 新功能

- **PTC 保留状态模式下自动注入「变量重复声明自救」提示**（section `dsh-my-memory:ptc-declaration`，order 10202）。
  - 背景：`persistent-in-memory`（或 `vm-script` + `scriptPersistence: true`）下，一个 Agent 的全部 `run_code` 共用同一个 REPL / VM context，顶层 `let` / `const` / `class` **跨调用永久保留**，第二次同名即 `SyntaxError`。而词法绑定不出现在 `globalThis`，模型看不到已用名字清单，此前只能靠随机后缀硬扛。
  - 判据只看 `ptcRuntime.retainsState`，且每次组装实时读取；`per-call`、`vm-script + scriptPersistence: false` 与非 PTC 部署一律返回空串，渲染器丢弃该段，**零字节成本**。
  - 正文刻意压到 **571 字节**（单测钉住 900 字节上限防反弹）：说清「声明跨调用保留、且报错的程序已经把名字留下」，给一条可直接抄的块作用域模板、两条退路（`await (async () => ...)()` 取返回值、`var` 重声明），并点名 `void` / `delete` 这两个放不掉名字的死路。
  - 注册失败降级为 warn，绝不打断 `apply` 拖垮记忆能力。
  - 排位紧跟全局提示词段（10202），在两个记忆段（10210 / 10220）之前：正文恒定不随用户数据变，改动记忆不会冲掉它的缓存前缀。