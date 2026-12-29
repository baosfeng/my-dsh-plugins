---
title: e2e 盲测（agent 在极简隔离实例里端到端验证）
description: 用户委托 agent 用真实模型 + 真实浏览器 + 真实落盘在极简隔离实例里验收；按插件生成用例、价值分级、分批一致性判定、历史待观察回归
---

# e2e 盲测（agent 端到端验证）

> **分工：** 用户本人人工自测 → [人工自测](人工自测.md)（发版 3c 门禁模板同源）；本文件是用户委托 **agent 自动执行** 的那条路径（同样产出 `verification/<插件>-<版本>.md`）。
> **何时用：** 修复了只在真实环境出现的问题、用户委托“你自己搭极简 dsh + 只装对应插件 + 全流程盲测”、发版前需要真实模型 / 真实 GUI / 重启恢复的验收。纯单测能覆盖的逻辑分支直接跑 `npm test`。

## 核心原则

1. **极简**：`dsh --profile <min> --from-default-profile web --dump-config` 从 shipped 模板派生（仅 `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`），只 `dsh plugin add link:` 待验插件。不要 `cp -R ~/.dsh/profiles/<prod>`（会带进别的自研插件与禁用位）。
2. **当前 provider**：把 `~/.dsh/profiles/desktop/cordis.patch.yml` 的 `- id: llm-pi-ai` 段（含 `providers`）原样复制到隔离 profile 的 `cordis.patch.yml`。`apiKeyEnv` 保留引用即可——凭据在 `~/.dsh/.credentials.yaml`，复制该文件到隔离 DSH_HOME 并 `chmod 600` 后模型即可用。**不打印、不提交密钥**，清理时删隔离副本。
3. **预置工作区（必须）**：没有工作区=合成器禁用，点「选择工作区」会弹 macOS 原生对话框卡死 agent。写隔离 `storages/workspace.json` 的 **v3** 结构（以 `~/.dsh/storages/workspace.json` 实际结构为真源）：`unit{name:'workspace',version:3}`、`global{initialized:true,workspaceIds:[uuid],archivedSessionIds:[],pinnedSessionIds:[]}`、`tables.workspaces[<uuid>] = {title, defaultEnvironmentId, sessionIds:[], createdAt, updatedAt}`、`tables.environments[<eid>] = {resources:[{kind:'dir',path:<realpath>}], createdAt, updatedAt}`。路径用 `realpath`（`/tmp` → `/private/tmp`），时间是 ISO 字符串。
4. **真实链路**：真实浏览器 + 真实模型 + 真实落盘 / 重启，不用 mock 事件代替；每个判据以落盘文件 / DOM / API 为准，不只看页面「看起来对了」。
5. **用例按插件生成，历史必跑**：不套固定问题清单。先做插件画像，再为每个功能点生成「问题 + 期望结果 + 判据」（见 [e2e盲测用例](e2e盲测用例.md)）；watchlist 里目标插件分节 + 通用分节的每一条历史问题都必须转成本次回归问题执行。
6. **按价值分级、低价值不测、多子 agent 并行**：每条用例标价值档位（P0 核心/数据安全/历史回归/发版门禁、P1 主要交互边界、P2 低频、跳过+理由）——没有用户可观察影响或已被单测/门禁覆盖的不浪费端到端时间，但「跳过」要写理由、不算通过。P0 + 选中的 P1 才排进批次；批次可派多个独立 subagent 并行，各自用独立隔离实例（DSH_HOME / 端口 / agent-browser session / 证据目录），互不共享。

## 步骤

1. **前置**：lead 给出本次改动 / bug 描述与 issue 号（据此标出与改动相关的关键用例）；同步主工作区到 `origin/main`（确认待验修复已在本地；`link:` 的 realpath 指向主工作区时它必须含修复）；读 watchlist 的目标插件分节与通用分节（目标插件没有专属分节时只跑通用分节，并在本次修复提交时补该插件分节）。
2. **隔离环境**：`DSH_HOME=/tmp/dsh-verify-<issue>`、独立端口（实测 3099）、复制凭据、派生极简 profile、装唯一插件、抽 provider 段、写 workspace.json（见下命令）。
3. **启动**：后台 job 跑 `dsh --profile <min> --port 3099 --no-open > log 2>&1`；就绪判据：日志出现 `dsh web: http://127.0.0.1:3099/?token=…`；**每次重启 token 变化，浏览器要重新 open 新 URL**。
4. **浏览器**：agent-browser 独立 `--session` 打开 URL；首次弹「预览版说明」点继续；每次操作后 `snapshot -i` 重取 ref；从 snapshot 提取 ref 用 `grep -o 'ref=e[0-9]*'`，别用 `grep -o 'e[0-9]*'`（会匹配到按钮文字里的 e）。
5. **插件画像 + 生成问题/期望**：读该插件 `README.md`、`package.json`（`dsh.client`/`kind`/`exports`）、`src/` 注册点（页签 / settings.section / slash 命令 / 路由 / 工具 / 事件）、`test/`、历史 issue。输出本次用例文件 `/tmp/dsh-verify-<issue>-evidence/cases-<插件>.md`：每个功能点 1 正向 + 1 反向/边界，涉及持久化/配置加「保存落盘 + 重启回读」，历史项逐条转成回归问题，并逐条标价值档位。期望写成可观察判据（DOM、API 码与字段、落盘文件、日志、外部收端）。盲测执行者只拿问题与期望，**不读修复实现**。
6. **分批执行（可多子 agent 并行）**：按维度拆批（默认 3 批：A 核心交互/对话/事件判定；B 插件功能 / UI / 命令 / API / 设置；C 持久化 / 重启 / 刷新 / 清理）。只把 P0 + 选中的 P1 派进批次，P2 有余力再测，跳过项写进清单「未测/跳过及理由」。**并行必须完全独立；只有串行才可共享同一实例**：并行的每个 subagent 各有 `DSH_HOME=/tmp/dsh-verify-<issue>-<agent>`、独立端口（如 3099/3100/3101）、独立 `agent-browser --session`、独立证据目录 `/tmp/dsh-verify-<issue>-<agent>-evidence/`（结果写 `results-<batch>.md`）；共享一个实例的批次必须串行、不并跑同端口，证据放 `/tmp/dsh-verify-<issue>-evidence/`。派发 prompt 只给：问题 + 期望结果 + 判据 + 隔离/清理要求 + 回报格式（PASS/FAIL/NA/未验证 + 原始证据），**不给修复实现**。等待上限：启动就绪行 1s×30；模型回复 5s×48（救场会多一轮，等新回合结束）；Release workflow 后台轮询 `ghops actions list` 10s×40；超时如实写「未验证」。
7. **一致性判定**：把各批结果汇总成矩阵（用例 × 批次）写入 `/tmp/dsh-verify-<issue>-evidence/consistency.md` 与 verification 清单。全部 PASS 且批次一致 → 通过；出现 FAIL → 阻断；出现批次间不一致 → 标 `INCONSISTENT`，复跑该用例定位（模型随机性 / 环境差异 / 真 bug），不得直接判通过；未验证项单独列。关键 P0 / 历史项至少 2 批；P1 至少 1 批。
8. **历史回归与追加**：watchlist 每条写入清单「历史回归（待观察项）」段（W-ID + PASS/FAIL + 证据）；本次盲测发现的新问题，修复后在同一次提交里把条目追加到 watchlist 对应插件分节（或新分节）并补回归问题模板。
9. **记录清单**：写 `verification/<插件>-<版本>.md`（标题沿用模板 `# 发版前人工自测清单 — <插件>@<版本>`；环境、用例文件、批次/一致性矩阵、历史回归段、逐项 [x] 带证据；执行者写「agent 按用户委托在隔离实例完成」）。未验证项单列：如真 max-tokens 端到端无法可靠触发、只单测覆盖；极简 profile 未装载其它插件时模板里的「插件间联动」写入未验证/环境限制。截图 / token 不进仓库。
10. **发版**：先确认用户已明确授权把本次盲测作为 3c 确认（如「盲测通过才算合格」）；得到授权后再跑 `node scripts/release.mjs <插件> --confirm-manual-tested --push`（后台 job，检查真实退出码）；未获授权时报告盲测结果，由用户自行确认或补人工自测。发版后等 Release workflow，npm registry 传播可能延迟数分钟（实测约 5 分钟 `npm view <pkg>@<ver>` 从 404 变 200）；GitHub Release 是主交付物。
11. **清理**：记下并 `job_kill` 自己起的后台 job（不只靠端口轮询）；等端口释放（轮询上限 15×1s；未释放先查进程 / job_kill，不要直接删目录）、`agent-browser --session <own> close`（不要 `--all`）、删隔离目录（含隔离凭据）、复查端口 / 进程 / `pgrep -fl 'choose folder'` / `ls -la $H/.credentials.yaml`（应不存在）/ `agent-browser doctor`；证据保留在隔离目录外的 `/tmp/<name>-evidence/`。

## 可复制命令（以 dsh 0.4.0-rc.1 + dsh-task-reliability 为例；换插件替换 PLUGIN / PROFILE / 端口 / 目录与插件专属 API / 落盘 / slash / 设置区）

```bash
REPO=/Users/bsfeng/IdeaProjects/my-dsh-plugins; cd "$REPO"
git fetch origin main && git merge --ff-only origin/main
dsh --version; lsof -ti :3099 || echo '3099 空闲'
H=/tmp/dsh-verify-553; PORT=3099; PROFILE=minverify; PLUGIN=dsh-task-reliability

# 1. 隔离 DSH_HOME + 极简 profile + 唯一插件 + 凭据副本
rm -rf "$H" && mkdir -p "$H/profiles" "$H/storages" "$H/workdir" "$H/shots"
cp ~/.dsh/.credentials.yaml "$H/.credentials.yaml" && chmod 600 "$H/.credentials.yaml"
DSH_HOME="$H" dsh --profile "$PROFILE" --from-default-profile web --dump-config >/dev/null
DSH_HOME="$H" dsh plugin --profile "$PROFILE" add link:"$REPO/plugins/$PLUGIN"
realpath "$H/profiles/$PROFILE/node_modules/$PLUGIN"

# 2. 抽 provider 段
node -e '
const fs = require("fs");
const src = fs.readFileSync(process.env.HOME + "/.dsh/profiles/desktop/cordis.patch.yml", "utf8").split("\n");
let start = src.findIndex((l) => l.trim() === "- id: llm-pi-ai");
if (start < 0) throw new Error("llm-pi-ai block not found");
let end = start + 1;
while (end < src.length && !/^- (id:|name:)/.test(src[end])) end++;
const block = src.slice(start, end).join("\n").replace(/\s+$/, "");
fs.writeFileSync(process.argv[1], "# 极简验证 profile：当前 provider 配置\n" + block + "\n");
' "$H/profiles/$PROFILE/cordis.patch.yml"

# 3. 预置 workspace.json（v3，realpath，ISO 时间）
node -e '
const fs = require("fs"), crypto = require("crypto");
const real = fs.realpathSync(process.argv[1]);
const wid = crypto.randomUUID(), eid = crypto.randomUUID(), now = new Date().toISOString();
const ws = {
  unit: { name: "workspace", version: 3 },
  global: { initialized: true, workspaceIds: [wid], archivedSessionIds: [], pinnedSessionIds: [] },
  tables: {
    workspaces: { [wid]: { title: "verify-553", defaultEnvironmentId: eid, sessionIds: [], createdAt: now, updatedAt: now } },
    environments: { [eid]: { resources: [{ kind: "dir", path: real }], createdAt: now, updatedAt: now } },
  },
};
fs.writeFileSync(process.argv[2], JSON.stringify(ws, null, 2));
' "$H/workdir" "$H/storages/workspace.json"

# 4. 启动（后台 job）并取就绪 URL
DSH_HOME="$H" dsh --profile "$PROFILE" --port "$PORT" --no-open > "$H/dsh-web.log" 2>&1
grep -o 'http://127.0.0.1:3099/?token=[^[:space:]]*' "$H/dsh-web.log" | head -1

# 5. 浏览器（独立 session；ref 每次 snapshot 重取）
export AGENT_BROWSER_SESSION=verify553
ab() { agent-browser --session "$AGENT_BROWSER_SESSION" "$@"; }
ab open "http://127.0.0.1:3099/?token=<token>"
s=$(ab snapshot -i 2>&1)
tb=$(echo "$s" | grep 'textbox "描述\|textbox "发消息' | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
ab fill "@$tb" "测试消息"
s=$(ab snapshot -i 2>&1)
send=$(echo "$s" | grep 'button "发送消息"' | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
ab click "@$send"
ab eval 'document.body.innerText'
ab screenshot "$H/shots/02-reply.png"
ab errors --json

# 6. API 与落盘核对（示例：task-reliability）
curl -s -o /tmp/info.json -w 'http=%{http_code}\n' "http://127.0.0.1:3099/task-reliability/api/info"
grep -n -A6 'id: task-reliability' "$H/profiles/$PROFILE/cordis.patch.yml"

# 7. 清理复查
for i in $(seq 1 15); do lsof -ti :3099 >/dev/null 2>&1 || break; sleep 1; done
agent-browser --session "$AGENT_BROWSER_SESSION" close
mkdir -p /tmp/dsh-verify-553-evidence && cp -R "$H/shots" /tmp/dsh-verify-553-evidence/ 2>/dev/null || true
rm -f "$H/.credentials.yaml" && rm -rf "$H"
lsof -ti :3099 || echo '3099 已释放'
ps aux | grep '[d]sh --profile minverify' | wc -l
pgrep -fl 'choose folder' || echo '无原生目录对话框进程'
agent-browser doctor | tail -5
```

- 证据目录：lead 用例文件 `/tmp/dsh-verify-<issue>-evidence/cases-<插件>.md`；每批结果 `results-<batch>.md` 放各自证据目录；一致性汇总 `consistency.md` 放 lead 证据目录。用例文件每行：`| 用例 | 问题（真实操作/prompt） | 期望结果（可观察判据） | 判据来源 | 历史项 |`。
- 关键回归项（含 watchlist）至少跑 2 批；批次间不一致 → 标 `INCONSISTENT` 复跑定位，不得直接判通过；FAIL 阻断；未验证单列。
- 设置入口随宿主版本变化：账号菜单→设置→左侧分区列表找该插件的 `settings.section` label（旧 `settings.plugins.tab` 已删，README 旧文案不可照抄）。
- 无法从文档确定的精确状态码：期望写「非 2xx 且无副作用（记录实际状态码）」。真实外部通道无凭据 / 未获许可时用本地收端验证结构、加签与字节数，平台实际接收记「未验证」。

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
| 套用其它插件的固定问题 | 每次先做插件画像再生成问题/期望；不同插件问题不同 |
| 把所有用例都测一遍 | 先按价值分级；P0 必测、P1 选测、P2 可略、无价值跳过并写理由 |
| 多个子 agent 共享实例 / 端口 / 浏览器 session | 每个子 agent 独立 DSH_HOME、端口、session、证据目录；共享实例只能串行 |
| 漏跑历史问题 | 开场先读 watchlist 对应分节，逐条转本次回归问题，结果写入清单 |
| 批次结果不一致直接判过 | 标 INCONSISTENT 复跑定位；只有全 PASS 且一致才通过 |
| 隔离实例被中断后凭据残留 | 清理复查 `ls -la $H/.credentials.yaml` 应不存在；清理必须删隔离副本 |

## 参考

- [e2e盲测用例](e2e盲测用例.md) — 用例生成指南、价值分级、插件画像、期望判据写法、历史问题待观察清单
- [人工自测](人工自测.md) — 用户本人人工自测与发版 3c 门禁模板
- [verification/README.md](../../verification/README.md) — 清单模板
- [发版流程](发版流程.md) — release.mjs 与门禁
