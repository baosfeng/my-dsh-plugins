---
name: dsh-e2e-blindtest
description: 用户委托 agent 在隔离极简 DSH 实例里做端到端盲测（真实模型 + 真实浏览器 + 真实持久化）时使用——覆盖修复/发版前功能验证、极简 profile 搭建与当前 provider 加载、按插件生成问题/期望、分批盲测与一致性判定、历史问题待观察回归、证据留痕与清理。不适用于用户本人人工自测（用 verifying-dsh-plugins）。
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
5. **用例按插件生成，历史必跑**：不套用固定问题清单。先对插件做画像，再为它的每个功能点生成「问题 + 期望结果 + 判据」（`references/e2e-cases.md`）；`references/regression-watchlist.md` 里目标插件分节 + 通用分节的每一条历史问题都必须转成本次回归问题执行。历史问题纳入待观察，下次禁止再出现。
6. **按价值分级、低价值不测，多子 agent 并行**：每条用例标价值档位（P0 核心/数据安全/历史回归/发版门禁、P1 主要交互边界、P2 低频、跳过+理由）——没有用户可观察影响或已被单测/门禁覆盖的不浪费端到端时间，但「跳过」要写理由、不算通过。P0 + 选中的 P1 才排进批次；批次可派多个独立 subagent 并行，各自用独立隔离实例（DSH_HOME / 端口 / agent-browser session / 证据目录），互不共享。

## 步骤（可复制命令见 references/runbook.md）

1. **前置**：lead 给出本次改动 / bug 描述与 issue 号（据此标出与改动相关的关键用例）；同步主工作区到 `origin/main`（确认待验修复已在本地；`link:` 的 realpath 指向主工作区时它必须含修复）；读 watchlist 的目标插件分节与通用分节（目标插件没有专属分节时只跑通用分节，并在本次修复提交时补该插件分节）。
2. **隔离环境**：`DSH_HOME=/tmp/dsh-verify-<issue>`、独立端口（实测 3099）、复制凭据、派生极简 profile、装唯一插件、抽 provider 段、写 workspace.json（命令见 runbook）。
3. **启动**：后台 job 跑 `dsh --profile <min> --port 3099 --no-open > log 2>&1`；就绪判据：日志出现 `dsh web: http://127.0.0.1:3099/?token=…`；**每次重启 token 变化，浏览器要重新 open 新 URL**。
4. **浏览器**：agent-browser 独立 `--session` 打开 URL；首次弹「预览版说明」点继续；每次操作后 `snapshot -i` 重取 ref；从 snapshot 提取 ref 用 `grep -o 'ref=e[0-9]*'`，别用 `grep -o 'e[0-9]*'`（会匹配到按钮文字里的 e）。
5. **插件画像 + 生成问题/期望**：读该插件 `README.md`、`package.json`（`dsh.client`/`kind`/`exports`）、`src/` 注册点（页签 / settings.section / slash 命令 / 路由 / 工具 / 事件）、`test/`、历史 issue。输出本次用例文件 `/tmp/dsh-verify-<issue>-evidence/cases-<插件>.md`：每个功能点 1 正向 + 1 反向/边界，涉及持久化/配置加「保存落盘 + 重启回读」，历史项逐条转成回归问题，并**逐条标价值档位（P0 / P1 / P2 / 跳过+理由）**。期望写成可观察判据（DOM、API 码与字段、落盘文件、日志、外部收端）。盲测执行者只拿问题与期望，**不读修复实现**。示例见 `references/e2e-cases.md`。
6. **分批执行（可多子 agent 并行）**：按维度拆批（默认 3 批：A 核心交互/对话/事件判定；B 插件功能 / UI / 命令 / API / 设置；C 持久化 / 重启 / 刷新 / 清理）。用例文件每条带「价值档位」；只把 P0 + 选中的 P1 派进批次，P2 有余力再测，跳过项写进清单「未测/跳过及理由」。**并行必须完全独立；只有串行才可共享同一实例**：并行的每个 subagent 各有 `DSH_HOME=/tmp/dsh-verify-<issue>-<agent>`、独立端口（如 3099/3100/3101）、独立 `agent-browser --session`、独立证据目录 `/tmp/dsh-verify-<issue>-<agent>-evidence/`（结果写 `results-<batch>.md`）；共享一个实例的批次必须串行、不并跑同端口，证据放 `/tmp/dsh-verify-<issue>-evidence/`。派发 prompt 只给：问题 + 期望结果 + 判据 + 隔离/清理要求 + 回报格式（PASS/FAIL/NA/未验证 + 原始证据），**不给修复实现**（盲测视角）。可中途追加 1 条用户式意见测返工。等待上限：启动就绪行 1s×30；模型回复 5s×48（救场会多一轮，等新回合结束）；Release workflow 后台轮询 `ghops actions list` 10s×40；超时如实写「未验证」。
7. **一致性判定**：把各批结果汇总成矩阵（用例 × 批次）写入 `/tmp/dsh-verify-<issue>-evidence/consistency.md` 与 verification 清单。全部 PASS 且批次一致 → 通过；出现 FAIL → 阻断；出现批次间不一致 → 标 `INCONSISTENT`，复跑该用例定位（模型随机性 / 环境差异 / 真 bug），不得直接判通过；未验证项单独列。关键 P0 / 历史项至少 2 批；P1 至少 1 批。
8. **历史回归与追加**：watchlist 每条写入清单「历史回归（待观察项）」段（W-ID + PASS/FAIL + 证据）；本次盲测发现的新问题，修复后在同一次提交里把条目追加到 watchlist 对应插件分节（或新分节）并补回归问题模板——下次盲测强制跑。
9. **记录清单**：写 `verification/<插件>-<版本>.md`（标题沿用模板 `# 发版前人工自测清单 — <插件>@<版本>`；环境、用例文件、批次/一致性矩阵、历史回归段、逐项 [x] 带证据；执行者写「agent 按用户委托在隔离实例完成」）。未验证项单列：如真 max-tokens 端到端无法可靠触发、只单测覆盖；极简 profile 未装载其它插件时模板里的「插件间联动」写入未验证/环境限制。截图 / token 不进仓库。
10. **发版**：先确认用户已明确授权把本次盲测作为 3c 确认（如「盲测通过才算合格」）；得到授权后再跑 `node scripts/release.mjs <插件> --confirm-manual-tested --push`（后台 job，检查真实退出码）；未获授权时报告盲测结果，由用户自行确认或补人工自测。发版后等 Release workflow，npm registry 传播可能延迟数分钟（实测约 5 分钟 `npm view <pkg>@<ver>` 从 404 变 200）；GitHub Release 是主交付物。
11. **清理**：记下并 `job_kill` 自己起的后台 job（不只靠端口轮询）；等端口释放（轮询上限 15×1s；未释放先查进程 / job_kill，不要直接删目录）、`agent-browser --session <own> close`（不要 `--all`）、删隔离目录（含隔离凭据）、复查端口 / 进程 / `pgrep -fl 'choose folder'` / `ls -la $H/.credentials.yaml`（应不存在）/ `agent-browser doctor`；证据保留在隔离目录外的 `/tmp/<name>-evidence/`。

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
| 套用其它插件的固定问题 | 每次先做插件画像再生成问题/期望；不同插件问题不同（见 references/e2e-cases.md） |
| 把所有用例都测一遍浪费时间 | 先按价值分级；P0 必测、P1 选测、P2 可略、无价值跳过并写理由 |
| 多个子 agent 共享实例 / 端口 / 浏览器 session | 每个子 agent 独立 DSH_HOME、端口、agent-browser session、证据目录；共享实例只能串行 |
| 用例文件 / 结果文件 / 一致性汇总放散 | lead 用例文件在 `/tmp/dsh-verify-<issue>-evidence/cases-<插件>.md`；每批结果 `results-<batch>.md` 放各自证据目录；汇总 `consistency.md` 放 lead 证据目录 |
| 找不到设置页入口 | 入口随宿主版本变化：账号菜单→设置→左侧分区列表找该插件的 settings.section 名称（旧 settings.plugins.tab 已删，README 旧文案不可照抄） |
| 用例精确状态码/真实外部通道未说明 | 状态码写「非 2xx 且无副作用（记录实际码）」；无凭据的通道用本地收端验证结构/字节，平台接收记未验证 |
| 需要对比不同模型做一致性 | 只在隔离 profile 改 `llm-pi-ai` 的 provider 并重启（token 会变，重取 URL）；单模型时用不同会话/批次 |
| 漏跑历史问题 | 开场先读 watchlist 对应分节，逐条转本次回归问题，结果写入清单 |
| 批次结果不一致直接判过 | 标 INCONSISTENT 复跑定位；只有全 PASS 且一致才通过 |
| runbook 片段 `$tb` 未定义 / 截图目录不存在 | 先 `snapshot -i` 取 textbox ref 再 fill；所有截图目录 `mkdir -p $H/shots` 提前建好 |
| 隔离实例被中断后凭据残留 | 清理复查 `ls -la $H/.credentials.yaml` 应不存在；清理必须删隔离副本 |

## 参考

- [references/runbook.md](references/runbook.md) — 可复制命令：隔离环境、provider 抽取、workspace.json 生成、插件画像、批次一致性记录、启动、浏览器操作、清理
- [references/e2e-cases.md](references/e2e-cases.md) — 按插件生成问题/期望的指南、插件形态维度表、期望判据写法
- [references/regression-watchlist.md](references/regression-watchlist.md) — 按插件分节的历史问题待观察清单与维护流程
- `verifying-dsh-plugins` skill — 用户本人人工自测与发版 3c 门禁模板
- `verification/README.md` — 清单模板
- `docs/开发指南/发版流程.md` — release.mjs 与门禁
