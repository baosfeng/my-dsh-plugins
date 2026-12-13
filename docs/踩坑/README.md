---
title: 踩坑记录
description: 症状 → 解法速查表：按报错关键词一行一条，教训已固化在代码里的只留指针
---

# 踩坑记录

> 先在本文件按报错关键词搜（英文报错原文照抄，便于 grep）。教训已由代码/门禁承担的不再留长文，只给固化位置；标「详见」的分组另有分篇。

## 发布与版本

> 详见 [发版坑.md](发版坑.md)、[跨插件依赖与降级.md](跨插件依赖与降级.md)

- `tag 与 package.json 版本不一致`、Release workflow 卡在校验 → expected 去掉 `v` 前缀；bump 后先提交再打 tag。
- `dry-run 也写版本号`、版本连跳两级致验证清单与 CHANGELOG 对不上 → 发版一次跑完 `--bump patch --push`；误 bump 用 git checkout 恢复。固化在 `scripts/release.mjs`
- push 被 pre-push 拦下报 `根 README.md 插件表缺少 <插件> 行（或版本不是 x.y.z）`、发版输出只有 `README.md: no row` → prettier 按列宽给短版本补空格（表里存在 `0.5.10` 时 `0.1.5` 写成 `| 0.1.5  |`），同步正则必须与 `check-docs.mjs` 同口径容忍空白。固化在 `scripts/lib/release-checks.mjs` 的 `readmeVersionRowRe`（防复发单测在 `scripts/test/release-checks.test.mjs`）
- 一次 `git push` 推了十几个 tag，**GitHub Actions 一个 run 都不触发**（远端 tag 齐全、Release/npm 全无动静）→ 一次 push 只应承载一个 ref，批量推 tag 时事件会被合并/丢弃；改成**逐个推**（`pushTagsIndividually`）+ 推后逐个确认触发（`confirmTagTriggered`），固化在 `scripts/lib/release-tag-push.mjs`。已推上去却没触发才用「删远端 tag → 稍等几秒 → 重推」补救（间隔太短也被节流，实测 ≥5s 有效）。发布后必须核对 `git ls-remote --tags` 与 Actions run 两侧
- `Error saving asset` / `Error creating asset temp dir` / `Error uploading` / action-gh-release 步骤吐 `<!DOCTYPE html>`（上传挂住数分钟）→ 两套 release workflow 同监听 `push: tags` 时**并发抢建同一个 Release**、互删同名 tgz；一个 tag 只留一套发布 workflow（`release-optimized.yml` 已删）+ 同 tag `concurrency` 串行。**判定看 Release/npm 交付物是否到位，不看单个 run 的红绿**。详见 [发版坑.md](发版坑.md)
- 并发发版残留孤儿实例、`EADDRINUSE`、实例互相踢 → 门禁 await 完再退出（失败路径也不提前 kill），端口由调度层预分配。固化在 `scripts/lib/release-checks.mjs`
- 发版脚本报 `npm <包>@<版本> 未在 5 分钟内发布` 而 npm 上其实已发布（或反之）→ 本机 npm 版本查询走镜像且缓存陈旧（实测本机某包显示旧版本、官方 registry 已是新版本），本地判定 npm 既慢又不准；已改为**发版后不再轮询 npm**（只等 GitHub Release）。核对以官方源为准：`npm view <包> version --registry=https://registry.npmjs.org`。固化在 `scripts/lib/post-release.mjs`、`scripts/test/post-release.test.mjs`
- 改了 origin 的 url 却仍推 GitHub → `pushurl` 优先于 `url`，两个都要改；推前用 `git remote get-url --push origin` 自检
- 推送卡在 `Connection timed out during banner exchange` / `ssh: connect to host github.com port 22: Operation timed out`，而 `gh-net check` 全绿 → 那检查的是 **HTTP 代理**通路，`push` 走的是 SSH：22 端口必须经代理，用 `GIT_SSH_COMMAND="ssh -o ProxyCommand='nc -X connect -x 127.0.0.1:7890 %h %p'" git push origin main`（先 `ssh -T git@github.com` 同法验证握手）。另：`ghops` 把代理探测结果缓存在 `~/.dsh/secrets/github-proxy-probe`，一次网络抖动被判 `ok:false` 后会**持续降级为直连**（表现为 `Operation too slow` <1000 B/s 或 `SSL_ERROR_SYSCALL`）——删掉该缓存文件即恢复探测；网络间歇时推送需带重试。另：`gh-net fix` 是**按自己的探测结果**重配的，而 `gh-net check` 的代理探测只给 6s 超时，瞬时抖动即误判「代理不可用」→ 把 git `http.proxy` 与 ghops 代理文件一并**清空**、全局退化为直连（`git ls-remote` 直接超时）。判定：先自测 `curl -s -o /dev/null -w '%{http_code}' --max-time 15 -x http://127.0.0.1:7890 https://api.github.com`，通了就别跑 `fix`；已被清空则按 `skills/dsh-github-triage/references/network-and-fork-pool.md`「网络前置」重设三层配置
- `git push https://…` 报 `could not read Username for 'https://github.com'` → 非交互环境没有凭据输入通道；HTTPS 推送须走 `ghops`（它用封装的凭据构造 askpass），不要试图直接 `git push https://`
- `dsh plugin add` 后缺依赖、缺 client 注入项 → 插件型依赖写 `dependencies`（peer 永不安装）；详见 [跨插件依赖与降级.md](跨插件依赖与降级.md)
- 用户单装后启动即 `Error: Cannot find module 'dsh-shared'` / `MODULE_NOT_FOUND`，而仓库内测试全绿 → 仓库内包被写在 `peerDependencies`：peer 不随 `npm install` / `dsh plugin add` 落地，仓库内测试却因根 workspace 的 `node_modules` 软链恒可解析。判据：server 面裸包 import 必须在 `dependencies`（`peerDependencies` 只声明宿主供给：cordis / react / react-dom / @deepseek-ai/*、Node 内置）；非宿主包 peer-only 即红，`npm pack` 产物离线重建最小依赖树后 import 入口必须成功。固化在 `standalone-install` 门禁（`node scripts/check-standalone-install.mjs`，issue #485）
- `Element type is invalid … but got: null`（新装用户整条 UI 挂掉）→ 缺跨插件 client 依赖且未真降级；门禁见 `scripts/lib/release-checks.mjs`、`scripts/test/release-checks.test.mjs`

## CI 与门禁

> 详见 [异步落盘与时序.md](异步落盘与时序.md)；巡检假阴性判据见 [工程效率规范](../开发指南/工程效率规范.md) 与 [构建与测试](../开发指南/构建与测试.md)

- 本地 pre-push 门禁「假红」：同一个插件 `npm test` 在 verify / release.mjs 里失败、单独跑却全绿，`release checks` 报 `单步超时 120.0s` → 先 `uptime` 看负载再判缺陷（实测批量发版把这台机 load 5 分钟均值压到 35+，依赖真实时钟的用例——如 webhook 重试链 1s+2s+4s——墙钟随之膨胀）；用 `VERIFY_CONCURRENCY=1` + 放宽 `VERIFY_STEP_TIMEOUT` / `VERIFY_TIMEOUT` 串行复跑，仍红才按真实失败处理
- Dependabot 面板 `0 条 open`、`ghops actions logs` 少一个失败 job → 只列 open 与归档残缺都不等于「不存在」，要显式查 closed 告警与 jobs 清单
- 本地门禁全绿、CI 首跑就红（报某引用路径不存在）→ 大小写不敏感的文件系统掩盖了真实文件名差异，判定必须枚举真实目录项
- 隔离实例里插件「少了 / client 不进 manifest / 设置页签不出现 / API 404」而代码与产物都正常 → 生产 profile 的 `cordis.patch.yml` 写着 `- id: <插件>` + `disabled: true`（与 `.dsh-market/state.json` 是**两处独立禁用来源**，手工复刻时两处都要看）；验证前 `grep -B1 'disabled: true' <隔离 profile>/cordis.patch.yml`，把待验插件改成 `false` 后 `watchUserPatches` 热重载即生效（实测改后页签立即出现）
- `GLIBC_2.33 not found`（jscpd 门禁恒红且没有任何 clone 清单）→ 先判「工具没跑起来」而不是重复超标；glibc < 2.34 回退纯 JS 的 4.x
- `chmod 0555` 后仍写入成功、降级用例捕获到的 warn 为 0 → root 无视权限位，改注入 `EISDIR`／`ENOTDIR`；例见 `plugins/dsh-shared/test/jsonl.mjs`
- `npm audit` 报 0 漏洞而实际有 moderate → 镜像源没有 advisories 端点；固化在 `scripts/lib/npm-audit.mjs`、`scripts/test/npm-audit.test.mjs`
- 为消 `js/file-system-race` 删掉 stat 导致类型闸门与字节账退化 → 改 `open` + fd `stat` + fd 读；固化在 `scripts/check-links.mjs`、`scripts/test/check-links-limits.test.mjs`
- CI 随机红一条（只读到 1 条而非 2 条）、本地连跑全绿 → 固定 sleep 等异步落盘；详见 [异步落盘与时序.md](异步落盘与时序.md)（新增固定 sleep 须写 `// sleep-ok: 理由`，门禁 `scripts/check-test-sleeps.mjs`）
- 同插件两个测试进程撞 `coverage` 目录、失败者没有 `Tests` 行 → 并行按插件划分；固化在 `scripts/test-all.sh`
- 本机 `~/.dsh` 配置莫名变成**测试夹具**、插件禁用状态丢失、用户配置回默认 → 测试里 `writeFileSync(patchFileOf(...))` 是**整文件覆盖**写入，而 `patchFileOf` 读 `process.env.DSH_HOME`、**为空时回退真实 `~/.dsh`**；cucumber 在同一进程串行跑场景、`process.env` 全局共享，场景间没有隔离保证，于是 `boot()` 设置/恢复 DSH_HOME 的窗口一漏就命中真实配置。修法：写入侧加 **fail-closed 路径断言**（目标落在真实 home 即抛错，绝不静默写）+ DSH_HOME 隔离提前到 `Before` / `beforeEach`，并加「DSH_HOME 缺失时写入必须抛错且真实文件 hash/mtime 零变化」的防回归用例
- `ghops pr checks` 报 CI 红但唯一失败项是 `github-advanced-security`，日志吐 `CAPIError: 400 The requested model is not supported`（`COPILOT_AGENT_MODEL: sweagent-capi:claude-opus-5[ReasoningEffort=medium]`）→ 该 check **不对应本仓任何 workflow**（`dynamic` 事件、平台侧 Copilot「Code scanning AI findings」/Autofix，仓库代码改不了），**显式判非阻断**（判读口径见 [构建与测试](../开发指南/构建与测试.md)）；别按自己的 diff 排查，也别改 `.github/workflows/`。**根本修法在平台侧**（需仓库管理员）：Settings → Code security 换掉不可用模型或关闭该功能；#415 同一功能 success → 平台侧间歇性配置/路由问题，非本仓代码。静态扫描覆盖面未降低：`.github/workflows/codeql.yml` 的 `Analyze (actions)` / `Analyze (javascript-typescript)` 与 `CodeQL` check 在 #412 / #413 全 success
- 本地插件测试全绿、CI 却红（`FAIL test/config-store.mjs > config-store suite`，期望行 `+ apiToken: {}`）→ CI 安装用的是**插件目录里的遮蔽副本**：插件级 `package-lock.json`（被 git 跟踪）把 `dsh-shared` 钉在 `https://registry.npmmirror.com/dsh-shared/-/dsh-shared-0.1.4.tgz`，而根 `package.json` 用 `file:plugins/dsh-shared`、**根才是唯一安装点**，于是复现的本机 `node_modules` 与 CI 各解析到不同 `dsh-shared` 版本（版本漂移）。判据：`git ls-files 'plugins/*/package-lock.json'` 必须为空，任何插件级 lock 一律删（插件目录不是安装点，lock 无权威性），**不要**在插件目录跑 `npm install`。固化在新门禁 `scripts/check-dep-resolution.mjs`（默认执行）：workspace 内每条「插件 → workspace 包」解析必须落在 `plugins/<pkg>/`，并登记进 `scripts/lib/gate-registry.mjs`、防回归单测 `scripts/test/dep-resolution.test.mjs`
- `GraphQL: refusing to allow a GitHub App to create or update workflow '.github/workflows/<file>' without 'workflows' permission` 而 PR 一直卡着不合并（dependabot 的 github_actions PR 上 `Dependabot Auto-Merge` job 变红）→ 分支落后 main、且 main 期间改过**同一个** workflow 文件，三方合并要合成「双方都没有的版本」，GitHub 视作 App 在创建/更新 workflow 文件而拒绝（`GITHUB_TOKEN` 拿不到 `workflows` 权限）。判据：同 token / 同工作流、但该文件未被 main 改过的 PR 能合（#467 run 38036184104）；分支新鲜的能合（#475、#467）；报错**只点名**双方都改的那个文件。处置：在该 PR 评论 `@dependabot rebase` 把分支同步到最新 main（新 push 会重跑工作流）。长期修复固化在 `.github/workflows/dependabot-auto-merge.yml`（先自愈 `gh pr update-branch` → 不成则评论 rebase 指令 → 仍不成降级 `::warning` 并写明维护者动作；其它错误照常失败），详见 issue #476 / PR #477

- `npm run verify` 唯一失败项是 format、报的全是**不是自己写的文件**（如外部流水线产出的原型 `docs/md渲染/原型/**/*.html`）→ 交付件的格式由产出它的流水线决定，`--write` 等于改交付件本身（原型的 anti-slop lint / verify 结论正是对那份字节的结论）→ 加进 `.prettierignore`（与 `plugins/*/lib/client.js` 同理），入库保持逐字节原样。判据：format 失败项里只要出现「由脚本 / 外部流水线生成、仓库不维护其格式」的路径，就该走 ignore 而不是格式化
- 静态断言「取某条 CSS 规则的声明块再逐条断言」用裸 `indexOf(sel)` 会抢到**合并规则**里的同名子串（`.tzx-md h1,…,h6{margin-top:0;font-weight:600}` 里含 `.tzx-md h6{`）→ 断言测的其实不是那条规则：改坏真规则可能**永远绿**（假阴性），失败时报「缺 XX」也会把人引错规则 → 取块前要求选择器出现在**行首**（`CSS.slice(lineStart, at).trim() === ''`），若保留这类静态断言，取块前要求选择器出现在行首（`CSS.slice(lineStart, at).trim() === ''`）

## 插件运行时与宿主 API

> 详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)；写放大与资源失控的分级选型见 [插件资源安全规范](../开发指南/插件资源安全规范.md)

- 插件已加载但事件 0 触发、路由 404、日志无报错 → 监听器注册随插件 fiber 被回收，要挂到常驻 root
- 插件详情页「包含的组件 · 1 异常」、原因 `webserver: duplicate prefix route "/md-render/api"`，而 API 实际仍 200 → 路由挂在**常驻 root**（为避免插件 fiber 回收后 404）后，HMR 重载会**丢弃 ES 模块缓存并重新求值插件模块**，模块级去重表（WeakMap）随之重置，旧路由却仍在 root 上活着 → 第二次注册撞重复。修法：去重表放**进程级**（`globalThis[Symbol.for(...)]`，按 webServer 实例分区）并「先撤旧再注册」，用 dsh-shared 的 `registerResidentRoute`（`plugins/dsh-shared/src/resident.ts`）；防回归 `plugins/dsh-md-render/test/route-reload.mjs`（用 `?reload=` 二次 import 模拟新模块实例）
- 页签偶发变纯文字、图标与徽标消失、刷新页面即恢复 → 样式注入排在了服务判空早退之后
- `yield* (intermediate value) is not async iterable` → `llm/stream` 的 handler 写成 async，把流包成了 Promise
- 升 0.2.1 后启动打印 `N entries did not activate`、某插件 `pending (waiting for service: webRuntime)` 且无 fatal → 0.2.1 已移除 webRuntime 服务；改用 dsh-shared `createTrustFence(ctx)`，删掉顶层 `inject: ['webRuntime']` 与 `ctx.webRuntime` 读取；详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)
- 监听器 `return` 了值、发送方只拿到 `undefined`（聚合端点给每个插件编造"运行中"）→ `emit` 不收集返回值、`parallel` 不返回结果，收集返回值只能用 `serial`；详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)
- 写进全局记忆 / 全局提示词 / agent 记忆条目后，**所有回合连败**、删掉那条又恢复正常 → 注入段把用户正文当成了宿主模板：`systemPrompt.section()` 默认 `interpolate: true`，正文里出现 `{{...}}` 就让整个 prompt 组装抛错，一条记忆连坐全部回合。修法：凡注入「用户/agent 可写的自由文本」一律 `interpolate: false`（全局记忆 / 全局提示词 / agent 记忆目录三处统一）；防回归 `plugins/dsh-my-memory/test/{prompt,prompts,agent-memory}.mjs` 各有一条 `interpolate === false` 断言 + 含 `{{title}}` 时原样保留。判定：`grep 'interpolate: false' plugins/<插件>/src` 覆盖到每一处 `section()` 注入
- 状态文件停在旧内容且不报错，只有 `write blocked … dropping pending snapshot` → 调度器与快照原语双节流互斥；详见 [异步落盘与时序.md](异步落盘与时序.md)
- 面板按钮无边框圆角、字号字体明显偏大（看着像浏览器默认按钮）→ 类名是字符串、TS 查不出来：某个 `className` 用了 `styles.ts` 里根本没定义的类名，样式静默为空。判定：把该 token 拿去 STYLES 里搜（`grep '.dsh-my-memory-<name> {'`）；防复发 `plugins/dsh-my-memory/test/client-style-contract.mjs`（扫描 `lib/client.js`，凡被使用的 `dsh-my-memory-*` 类名必须在 STYLES 有定义）
- 要靠改宿主「硬编码且不持久化」的布局值（如右侧边栏首次打开宽度 45%），而 `ctx.layout` / `ctx.sidebarRight` 都没有宽度面 → 走**已注册 root 席位的 store 座位**：`ctx.slots.entries('root')` 找到 ui-layout 条目 → `entry.store.create()`（handle 形态；AppFrame 订阅的同一实例）→ `actions.setRightbar(px)`。只在快照字段为 `null`（本次运行尚无偏好）时写、非 handle 形态一律不猜调用、全链路 detect 静默降级 + `ctx.slots.subscribe('root', …)` 应对 HMR 重挂载；固化在 `plugins/dsh-file-activity/src/client/parts/rightbar-width.ts`，防回归 `plugins/dsh-file-activity/test/client-rightbar-width.mjs`
- 升 0.3.0-rc.1 后启动打印 `N entries did not activate`，逐条 `cannot get property "root" without inject`；guardian 例外：fiber 显示 ACTIVE 但 `applyInner` 未执行（`/guardian/api` 404、`$DSH_HOME/guardian/` 不生成）= 被外层 try/catch 吞掉的静默降级 → cordis 4.2 把 `ctx.root` 从普通属性改成符号 `Symbol.for('cordis.root')`，Context Proxy 对未声明属性直接 throw，`?? ctx` 兜不住。修法：统一用 dsh-shared `rootContext(ctx)`（先符号、再旧属性、最后自身）；详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)
- 升 0.3.0-rc.1 后插件能激活，但「设置」里的插件设置页整块消失且**无任何报错** → `settings.plugins.tab` 已随 0.2.2-rc.3 删除，`slots.inject` 对未声明槽位只等待、不抛错；设置页改注册 `settings.section`（list/root，`id` + `order` + 惰性 `label`，同时出现在设置导航与插件管理器对应 bundle 页）；详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)
- 升 0.3.0-rc.1 后浏览器内调用正常，但本机 cron / 外部客户端 / IM 中转调插件 API 全 `401` → 0.3.0 的 `WebRoute.auth` 缺省 `required`（0.2.x 无此字段，路由默认放开）；对外入口（远程控制 / 远程 trigger）显式 `auth: 'anonymous'`，鉴权仍由插件自己的 fence + token 承担；详见 [宿主运行时陷阱.md](宿主运行时陷阱.md)

- 改完插件 `lib` 后以为「profile 里的 `patchReload: "live"` 会热加载」或只能重启 app → `patchReload` 在当前宿主是**死字段**（安装包 `app.asar` 命中 0 次，对照 `dsh-hmr` 85 次）；真正生效的是 base bundle 的 `hmr` 行（桌面默认开、`root: []`）。`npm run build` 后改一次 `~/.dsh/profiles/desktop/cordis.patch.yml` 内容触发 profile 重组，约 2–3s 生效；没有 host 重启入口（无 CLI / HTTP / SIGHUP）。详见 [热重载与重启](../开发指南/热重载与重启.md)
- 用户根目录冒出 `context/`、`observability/` 等目录（桌面版）→ 插件把 `$DSH_HOME` 的 fallback 写成**裸 `homedir()`**：宿主只在 boot 时 `ctx.provide('dshHomePath')` / 内部配置里持有 home，**不保证把 `DSH_HOME` 注入插件进程的 `process.env`**；未设时家目录 ≠ home。fallback 必须是 `join(homedir(), '.dsh')`（官方默认），并在无 `DSH_HOME` 的测试里断言路径落在 `~/.dsh` 下（只断言「不在 /tmp」对两种 fallback 都绿，抓不到）。固化在 `plugins/dsh-my-context/src/store.ts` 的 `stateFile()`、`plugins/dsh-my-observability/src/store-persist.ts` 的 `dataHome()`，防回归 `test/host-store.mjs`、`test/host-mutation.mjs`；存量数据用 `~/.dsh/tools/migrate-home-root-data.mjs` 幂等并入

## 验证环境

> 人工起隔离实例的完整步骤与坑：`skills/verifying-dsh-plugins/`（references/isolation-instance.md）。

- 部分插件 client bundle 不进 manifest、server API 404 而日志无报错 → 复刻 profile 时带上了插件管理器的禁用名单
- 验证全绿但实例加载的是主工作区版本（或反过来假失败）→ 隔离副本的 node_modules 软链指向主工作区，先 `realpath` 核对
- 点「选择工作区」后 DOM 无菜单、进程挂着 `osascript` 原生目录对话框 → 无工作区时改用参数预置工作区

## profile 与宿主来源

- `dsh plugin add` 后插件「装了却没生效」、`bundles` 里静静少一行且**没有任何日志** → 0.2.0-rc.2 的 reconcile 会过滤掉它不认可的条目（`@deepseek-ai/dsh-plugin-manager/lib/types/operations.js:44-72`，丢弃分支零日志，官方缺陷）；且**对已装插件重跑 `add` 会整表重算**，手工补的 bundles 行一并被覆盖。规避：已装插件不重跑 `add`、不手改 bundles 后再跑 `add`。装后自检一行式（`dsh-` 开头却不在 bundles 里的就是被丢掉的；`dsh-shared` 等 `dsh.kind=library` 的库本就不该进 bundles）：`node -e 'const fs=require("fs");const H=process.env.HOME+"/.dsh/profiles/desktop";const b=new Set(require(H+"/package.json").dsh.profile.bundles);console.log(fs.readdirSync(H+"/node_modules").filter(n=>n.startsWith("dsh-")&&!b.has(n)).join(", ")||"（无）")'`
- 纯桌面 App 环境（已删 npm 全局 `dsh`）下取证脚本报 `需要参考源…与已安装宿主(缺失)同时在场`、全机 `find` 不到 `<hostDir>/node_modules/@deepseek-ai` → 桌面 App 的宿主依赖树在 `DeepSeek Harness.app/Contents/Resources/app.asar` **归档内**（`app.asar/dsh/package.json` 是 `@deepseek-ai/dsh-desktop-runtime`，普通 `existsSync` 看不见），npm prefix 类探测必然失效。正确姿势：① 解析 asar 头按字节读，按需读单个文件、不整树解包（`plugins/dsh-my-guardian/scripts/lib/asar-host.mjs`；287 个包 914 个 lib 文件实测约 24ms，成本可忽略）；② **asar 内路径只能读、不能 `import()`**（Node ESM loader 打不开归档，报 `ENOTDIR`），所以「可 import 的宿主」与「可扫描取证的宿主」必须拆成两个解析器（`installedHostDir()` / `installedHostScanDir()`），别把 asar 路径喂给起真实 loader 的测试；③ 桌面版宿主**不带 `.d.ts`**（同一版本从 npm 装则带），声明通道失效、只剩 `ctx.*` 派发通道可取证，结论强度要一并声明；④ 取不到已装宿主时**降级保留上一次取证结果**并打印说明，绝不凭空生成"已装宿主清单"。守护脚本的宿主事件取证同理（`loader/entry-init` 的真实 payload 只能从宿主树现场取；实现 `plugins/dsh-my-guardian/scripts/host-events.mjs`，防回归 `test/host-event-source.mjs`）。

- 宿主换了版本（桌面 App 自动更新 / 换安装轨）后 `host-event-contract` 报「已装宿主版本已变：跑 node scripts/host-events.mjs --update 重新取证并复核插件监听」→ fixture 冻的是**取证当时那台宿主**的事件清单，版本对不上就整体判红（哪怕事件集没变）。正解：`node plugins/dsh-my-guardian/scripts/host-events.mjs --update` 重写 reference（在场参考源）+ installed（在场宿主）两段，然后**人工复核** `fallbackEvidence`（`--update` 明确不碰它，marker 要自己按 `src/events.ts` 的 `HOST_EVENT_FALLBACKS` 对在场宿主再取一次），并 diff 出被删事件、逐个确认本仓有没有 `ctx.on` 依赖（只出现在 fixture 的 reference 段就不算依赖）。

## 工具链与脚本

> 详见 `skills/dsh-github-triage/references/network-and-fork-pool.md`

- fork 基线落后远端 main、`git cherry` 把已 squash 合并的工作全标未应用 → clone 不复制 remote-tracking refs，判定落地要用 patch-id
- fork 里 `git commit` 秒过、无 lint-staged 输出，直到 CI 才红 → 钩子挂载信息没随 clone 复制过去
- 全仓文本扫描脚本无任何输出挂死、被超时杀掉 → 压缩产物的超长单行让正则回溯退化；固化在 `scripts/check-links.mjs`
- 非 TTY 下写命令只打一行警告就真实执行（曾误触发远端流水线）→ fail-closed 闸门：非 dry-run／`--yes`／TTY 直接退出
- fork 池里 pre-push verify 恒报「目标路径在临时目录之外时拒绝写入」失败（`24 通过 / 1 失败`），主工作区与 CI 都不复现 → 用例拿 `process.cwd()`（或仓库根）代表「临时目录之外的路径」，而 fork 池工作区就在 `$TMPDIR` 之下，前提不成立 → 每个 agent 只能 `HUSKY=0` 绕过，门禁形同虚设。改用 `join(dirname(tmpdir()), …)` **按构造**取（别用 `homedir()`——容器 `HOME=/tmp` 会重踩）。fork 池的钩子 / 基线 / TMPDIR 三处失效详见 `skills/dsh-github-triage/references/network-and-fork-pool.md`
