---
name: dsh-e2e-blindtest
description: 用户委托 agent 在隔离极简 DSH 实例里做端到端盲测（真实模型 + 真实浏览器 + 真实持久化）时使用——覆盖修复/发版前功能验证、极简 profile 搭建与当前 provider 加载、真实 GUI 走查、证据留痕与清理。不适用于用户本人人工自测（用 verifying-dsh-plugins）。
---

# DSH 极简实例端到端盲测（dsh-e2e-blindtest）

把「启动成功」变成「真实流程走通」：在隔离的极简 DSH 实例里（shipped web 模板 + 仅待验插件 + 当前 provider），用真实模型和真实浏览器走一遍用户路径，留证据、写清单、按结果发版。

分工：用户本人人工自测 / 发版 3c 门禁模板 → `verifying-dsh-plugins`；本 skill 是用户委托 agent 自动执行的那条路径（同样产出 `verification/<插件>-<版本>.md`）。

## 何时用

- 修复了只在真实环境出现的问题（如 #553 误判截断），需要端到端证明修复
- 用户委托「你自己搭极简 dsh + 只装对应插件 + 全流程盲测」
- 发版前需要真实模型 / 真实 GUI / 重启恢复的验收（不只是单测 / verify）

不要用：纯单测能覆盖的逻辑分支（直接跑 `npm test`）；用户本人要手点的人工自测（交回 `verifying-dsh-plugins`）。

## 核心原则

1. **极简**：`dsh --profile <min> --from-default-profile web --dump-config` 从 shipped 模板派生（仅 `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`），只 `dsh plugin add link:` 待验插件。**不要** `cp -R ~/.dsh/profiles/<prod>`（会把别的自研插件与禁用位一起带进来）。
2. **当前 provider**：把 `~/.dsh/profiles/desktop/cordis.patch.yml` 的 `- id: llm-pi-ai` 段（含 `providers`）原样复制到隔离 profile 的 `cordis.patch.yml`。`apiKeyEnv` 保留引用即可——凭据在 `~/.dsh/.credentials.yaml`（含 `OLLAMA_API_KEY` / `EZ_LOOK_API_KEY` 等记录），复制该文件到隔离 DSH_HOME 并 `chmod 600` 后模型即可用（实测 4 组 provider 8 个模型都出现在选择器里）。**不打印、不提交密钥**，清理时删隔离副本。
3. **预置工作区（必须）**：没有工作区=合成器禁用，点「选择工作区」会弹 macOS 原生对话框卡死 agent。写隔离 `storages/workspace.json` 的 **v3** 结构（DSH 0.4.0-rc.1 实测；宿主升级后以 `~/.dsh/storages/workspace.json` 的实际结构为真源）：`unit{name:'workspace',version:3}`、`global{initialized:true,workspaceIds:[uuid],archivedSessionIds:[],pinnedSessionIds:[]}`、`tables.workspaces[<uuid>] = {title, defaultEnvironmentId, sessionIds:[], createdAt, updatedAt}`、`tables.environments[<eid>] = {resources:[{kind:'dir',path:<realpath>}], createdAt, updatedAt}`。路径用 `realpath`（`/tmp` → `/private/tmp`），时间是 ISO 字符串。
4. **真实链路**：真实浏览器 + 真实模型 + 真实落盘 / 重启，不用 mock 事件代替；每个判据以落盘文件 / DOM / API 为准，不只看页面「看起来对了」。

## 步骤（可复制命令见 references/runbook.md）

1. 同步主工作区到 `origin/main`（确认待验修复已在本地；`link:` 的 realpath 指向主工作区时，它必须是含修复的版本）。
2. 建隔离 `DSH_HOME=/tmp/dsh-verify-<issue>`、独立端口（实测 3099）、复制凭据、派生极简 profile、装唯一插件、抽 provider 段、写 workspace.json。
3. 后台启动 `dsh --profile <min> --port 3099 --no-open > log 2>&1`；就绪判据：日志出现 `dsh web: http://127.0.0.1:3099/?token=…`；**每次重启 token 变化，浏览器要重新 open 新 URL**。
4. agent-browser 独立 `--session` 打开 URL；首次弹「预览版说明」点继续；`snapshot -i` 循环拿 ref（每次操作后重新 snapshot；从 snapshot 提取 ref 用 `grep -o 'ref=e[0-9]*'`，别用 `grep -o 'e[0-9]*'`——会匹配到按钮文字里的 e）。
5. 盲测场景：**按待验插件的改动与自身功能设计；下面 API / 落盘 / 命令 / 设置路径是 `dsh-task-reliability` 的示例，换成其他插件时替换成它自己的**（页签、slash 命令、HTTP 路由、落盘文件名、设置区名称——从该插件 README、`src/` 里路由注册 / settings.section 注册 / 落盘文件名 grep 得到）。**等待判据**：启动等就绪行 1s × 30 次；模型回复轮询 `snapshot -i` 直到不再含「运行中 / 停止」且回复出现（5s × 48 次，约 4 分钟）；救场会多一轮，等新一轮结束再取证；超时如实写「未验证」，不包装成通过；发版后 Release workflow 用后台轮询 `ghops actions list`（10s × 40 次）等 completed。

#553 示例：
   - **正向**：prompt 要求回复末行 `**……。**` 加粗收尾 → 检查 DOM 有 `<strong>`（GUI 的 innerText 不显示星号，必须查 DOM / 落盘）→ 页面与会话无「回合输出未完成」注入。
   - **反向（证明链路还在）**：prompt 要求末行是无标点长句（>30 字）→ 出现「【回合输出未完成】…末行疑似未收句…」，且不含「达到输出长度上限」；等救场后的新回合结束再取证（救场会多一轮）。
   - **插件全流程（示例）**：右侧边栏页签渲染；`/task` 与 `/task register`；API（`curl http://127.0.0.1:3099/task-reliability/api/info` 实测无 cookie 返回 200，插件路由 auth anonymous；宿主 API 才需 cookie）；设置入口=账号菜单→设置→任务可靠性，改 `retryMax` 3→5 保存后查 profile `cordis.patch.yml` 写入 `retryMax: 5`；重启同 DSH_HOME 回读 5、任务仍 active（API info + 面板）；刷新后页签仍在。
   - **Console**：`agent-browser errors --json`；区分宿主极简模板错误与插件错误（实测极简 web 模板有 1 条 `ModelsSettingsStore.read` 的 `cannot get required service "remote"`，与待验插件无关；「插件相关报错 0」可判通过，但必须写进未验证 / 环境限制）。
6. 记录：写 `verification/<插件>-<版本>.md`（标题沿用模板 `# 发版前人工自测清单 — <插件>@<版本>`；真实环境、逐项 [x] 带证据；执行者字段写明「agent 按用户委托在隔离实例完成」）。未验证项单列：真 max-tokens 端到端无法可靠触发、只单测覆盖；极简 profile 未装载其它插件时，模板里的「插件间联动」项写入未验证 / 环境限制（极简盲测不适用）。截图 / token 不进仓库。
7. 发版：先确认用户已明确授权把本次盲测作为 3c 确认（如「盲测通过才算合格」）；得到授权后再跑 `node scripts/release.mjs <插件> --confirm-manual-tested --push`（后台 job，检查真实退出码）；未获授权时报告盲测结果，由用户自行确认或补人工自测。发版后等 Release workflow，npm registry 传播可能延迟数分钟（实测约 5 分钟 `npm view <pkg>@<ver>` 从 404 变 200）；GitHub Release 是主交付物。
8. 清理：记下并 `job_kill` 自己起的后台 job（不只靠端口轮询）；等端口释放（轮询上限 15×1s；未释放先查进程 / job_kill，不要直接删目录）、`agent-browser --session <own> close`（不要 `--all`）、删隔离目录（含隔离凭据）、复查端口 / 进程 / `pgrep -fl 'choose folder'` / `ls -la $H/.credentials.yaml`（应不存在）/ `agent-browser doctor`；证据保留在隔离目录外的 `/tmp/<name>-evidence/`。

## 常见错误

| 现象 | 修法 |
|---|---|
| 模型 401 / 选择器缺 provider | 隔离 DSH_HOME 要有 `~/.dsh/.credentials.yaml` 副本（chmod 600）且 profile 有 `llm-pi-ai` providers 段 |
| 点选择工作区卡死 / 发不出消息 | 没预置 workspace.json（用 v3 结构、realpath 路径） |
| 重启后浏览器 401 / 空白 | token 每次重启都变，重新 open 新 token URL |
| GUI 里看不到 `**` 以为模型没加粗 | innerText 丢 markdown 记号，查 DOM `<strong>` 或落盘 |
| 页面能开但插件没生效 | 先 grep 日志 `did not activate` / `waiting for service`、检查 profile bundles 与两处 disabled |
| 设置「保存了」但重启丢失 | 以 profile `cordis.patch.yml` 落盘 + 重启回读为准 |
| 发版 workflow 成功但 npm 404 | registry 传播延迟几分钟；以 workflow 日志 `published to npm` + 稍后 `npm view` 复核 |
| 清理后端口又冒出来 | 进程退出会重建子目录；先等端口释放再删目录，删后复查 |
| 等模型 / workflow 超时后仍继续等或直接判过 | 用上面的轮询上限；超时写未验证；救场场景多等一轮 |
| runbook 片段 `$tb` 未定义 / 截图目录不存在 | 先 `snapshot -i` 取 textbox ref 再 fill；所有截图目录 `mkdir -p $H/shots` 提前建好 |
| 隔离实例被中断后凭据残留 | 清理复查 `ls -la $H/.credentials.yaml` 应不存在；清理必须删隔离副本 |

## 参考

- [references/runbook.md](references/runbook.md) — 可复制命令：隔离环境、provider 抽取、workspace.json 生成、启动、浏览器操作、发版、清理
- `verifying-dsh-plugins` skill — 用户本人人工自测与发版 3c 门禁模板
- `verification/README.md` — 清单模板
- `docs/开发指南/发版流程.md` — release.mjs 与门禁
