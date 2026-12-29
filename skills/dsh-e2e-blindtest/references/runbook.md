# runbook — 极简 DSH 实例 e2e 盲测可复制命令

以下命令以 `dsh 0.4.0-rc.1` + 待验插件 `dsh-task-reliability` 为例；换插件时替换 `PLUGIN` / `PROFILE` / 端口 / 目录，并替换该插件专属的 API 路径 / 落盘文件 / slash 命令 / 设置区（第 5–6 节）。

## 0. 变量与前置

```bash
REPO=/Users/bsfeng/IdeaProjects/my-dsh-plugins
cd "$REPO"
git fetch origin main && git merge --ff-only origin/main   # 确认待验修复在本地
dsh --version
lsof -ti :3099 || echo '3099 空闲'
H=/tmp/dsh-verify-553
PORT=3099
PROFILE=minverify
PLUGIN=dsh-task-reliability
```

## 1. 隔离 DSH_HOME + 极简 profile + 唯一插件 + 凭据副本

```bash
rm -rf "$H" && mkdir -p "$H/profiles" "$H/storages" "$H/workdir" "$H/shots"
cp ~/.dsh/.credentials.yaml "$H/.credentials.yaml" && chmod 600 "$H/.credentials.yaml"
DSH_HOME="$H" dsh --profile "$PROFILE" --from-default-profile web --dump-config >/dev/null
DSH_HOME="$H" dsh plugin --profile "$PROFILE" add link:"$REPO/plugins/$PLUGIN"
# 确认 link 到含修复的代码（realpath 指向主工作区也行，但主工作区必须已同步到修复 commit）
realpath "$H/profiles/$PROFILE/node_modules/$PLUGIN"
```

## 2. 加载当前 provider（从 desktop profile 抽取 llm-pi-ai 段）

```bash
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
DSH_HOME="$H" dsh --profile "$PROFILE" --dump-config 2>&1 | grep -nE 'llm-pi-ai|providers|ez-look|ollama' | head
```

apiKeyEnv 保留引用即可；凭据来自 `$H/.credentials.yaml`（不要打印或提交密钥，清理时删除隔离副本）。

## 3. 预置工作区 workspace.json（v3，realpath 路径，ISO 时间；宿主升级后以 `~/.dsh/storages/workspace.json` 实际结构为真源）

```bash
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
console.log("workspace", wid, real);
' "$H/workdir" "$H/storages/workspace.json"
```

## 4. 启动（后台 job）与就绪判据

```bash
DSH_HOME="$H" dsh --profile "$PROFILE" --port "$PORT" --no-open > "$H/dsh-web.log" 2>&1
# 用 run_in_background 跑；等日志出现就绪行：
grep -o 'http://127.0.0.1:3099/?token=[^[:space:]]*' "$H/dsh-web.log" | head -1
# 重启后 token 会变：每次重启重新取 URL 再 open
```

## 4.5 插件画像与用例生成（按插件不同，不套固定问题）

```bash
# 只读画像：功能列表 / 形态 / 注册点 / 持久化 / 历史问题
cd "$REPO"
sed -n '1,80p' "plugins/$PLUGIN/README.md"
PLUGIN="$PLUGIN" node -e 'const p=require("./plugins/"+process.env.PLUGIN+"/package.json"); console.log(JSON.stringify({dsh:p.dsh, exports:p.exports}, null, 2))'
grep -rnE 'sidebarRightTabs|settings\.section|settings\.plugins|register\(|defineTool|ctx\.on\(|/api/' "plugins/$PLUGIN/src" | head -30
# 读 references/e2e-cases.md 的形态维度表 + watchlist 的 $PLUGIN 分节，生成本次用例文件：
mkdir -p /tmp/dsh-verify-553-evidence
$EDITOR /tmp/dsh-verify-553-evidence/cases-$PLUGIN.md
```

用例文件每行：`| 用例 | 问题（真实操作/prompt） | 期望结果（可观察判据） | 判据来源 | 历史项 |`。每个功能点至少 1 正向 + 1 反向/边界；有持久化/设置就加「保存落盘 + 重启回读」；watchlist 条目的期望必须转成可观察判据（不要照抄模板）。

## 5. 浏览器操作（独立 session；ref 每次 snapshot 重取；textbox 名称按页面实际文案替换）

```bash
export AGENT_BROWSER_SESSION=verify553
ab() { agent-browser --session "$AGENT_BROWSER_SESSION" "$@"; }
ab open "http://127.0.0.1:3099/?token=<token>"
# 首次弹「预览版说明」：snapshot 找 button "继续" 的 ref，click
s=$(ab snapshot -i 2>&1)
tb=$(echo "$s" | grep 'textbox "描述\|textbox "发消息' | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
ab fill "@$tb" "测试消息"
s=$(ab snapshot -i 2>&1)
send=$(echo "$s" | grep 'button "发送消息"' | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
ab click "@$send"
# 等回复完成：snapshot 不再含「运行中/停止」，且页面出现回复；再取证（5s × 48 次，超时写未验证）
ab eval 'document.body.innerText'
ab eval 'Array.from(document.querySelectorAll("strong")).slice(-3).map(e=>e.textContent).join(" || ")'
ab screenshot /tmp/dsh-verify-553/shots/02-reply.png
ab errors --json
```

判据要点：GUI innerText 不显示 markdown 星号 → 查 `<strong>` DOM 或落盘；救场注入会多一轮，等新回合完成再取证；`/task` 与 `/task register` 直接在合成器输入框发送即可；设置入口=账号菜单→设置→任务可靠性。

## 6. API 与落盘核对

> 以下 API 路径 / 落盘文件 / slash 命令是 `dsh-task-reliability` 示例；换插件时替换为它自己的。

```bash
curl -s -o /tmp/info.json -w 'http=%{http_code}\n' "http://127.0.0.1:3099/task-reliability/api/info"
node -e 'const j=require("/tmp/dsh-verify-553/task-reliability.json"); console.log(j.tasks.map(t=>t.description+":"+t.status).join(","))'
grep -n -A6 'id: task-reliability' "$H/profiles/$PROFILE/cordis.patch.yml"
```

## 6.5 分批盲测与一致性记录（写到 verification 清单或证据目录 consistency.md）

```markdown
| 用例 | 问题+期望 | 批次 A | 批次 B | 一致性 |
|---|---|---|---|---|
| TC-01 | ... | PASS/FAIL/NA/未验证 + 证据 | PASS/FAIL/NA/未验证 + 证据 | 一致 / INCONSISTENT |
```
- 默认 3 批：A 核心交互/对话/事件判定；B 插件功能/UI/命令/API/设置；C 持久化/重启/刷新/清理。每批用独立 `agent-browser --session batchA|batchB|batchC`；共享实例串行执行。
 - 证据目录约定：lead 的用例文件在 `/tmp/dsh-verify-<issue>-evidence/cases-<插件>.md`；每批结果 `results-<batch>.md` 放各自证据目录；一致性汇总 `/tmp/dsh-verify-<issue>-evidence/consistency.md`。
- 关键回归项（含 watchlist）至少跑 2 批；批次间不一致 → 标 `INCONSISTENT` 复跑定位（模型随机性 / 环境差异 / 真 bug），不得直接判通过；FAIL 阻断；未验证单列。

## 6.6 多子 agent 并行执行（每批独立隔离实例）

派发前先在用例文件标价值档位（P0 / P1 / P2 / 跳过+理由），只派 P0 + 选中的 P1；低价值/无用户影响的项不派测试，写进清单「未测/跳过及理由」。每个 subagent 独立资源，严禁共享 DSH_HOME / 端口 / agent-browser session（会串台污染）：

| 批次 | 子 agent | DSH_HOME | 端口 | agent-browser session | 证据目录 | 用例范围（按插件生成） |
|---|---|---|---|---|---|---|
| A | e2e-<issue>-a | /tmp/dsh-verify-<issue>-a | 3099 | e2e-<issue>-a | /tmp/dsh-verify-<issue>-a-evidence | P0 核心交互/对话/事件 |
| B | e2e-<issue>-b | /tmp/dsh-verify-<issue>-b | 3100 | e2e-<issue>-b | /tmp/dsh-verify-<issue>-b-evidence | P0/P1 功能/UI/命令/API/设置 |
| C | e2e-<issue>-c | /tmp/dsh-verify-<issue>-c | 3101 | e2e-<issue>-c | /tmp/dsh-verify-<issue>-c-evidence | 持久化/重启/刷新/清理 |

派发 prompt 必含：① 只给问题 + 期望结果 + 判据，**不给修复实现 / diff**；② 只操作自己的 DSH_HOME / 端口 / session / 证据目录；③ 回报 `PASS / FAIL / NA / 未验证` + 原始证据；④ 收尾只清自己的实例 / 端口 / session；⑤ 由 lead 指定哪几条关键 P0 / 历史项必须至少两个批次独立覆盖（供一致性比对）。**并行必须完全独立；只有串行才可共享同一隔离实例**（共享时不并跑同端口）；每个子 agent 各自写 `results-<batch>.md` 供汇总。

设置入口确认（随宿主版本变化）：账号菜单→设置→左侧分区列表找该插件 `src/` 里 `settings.section` 的 label（如「通知提醒」「任务可靠性」「文件活动」）；旧 `settings.plugins.tab` 已删除，README 的旧文案不能照抄。

> 无法从文档确定的精确状态码：期望写「非 2xx 且无通知副作用（记录实际状态码）」，由 lead 核实。真实外部通道无凭据 / 未获许可时用本地收端验证结构、加签与字节数，平台实际接收记「未验证」；浏览器原生通知 / 提示音等不可稳定观察的记「未验证 + 单测覆盖」。长退避测试在允许范围内调短配置。

## 7. 清理复查

```bash
export AGENT_BROWSER_SESSION=verify553
# 启动时记下工具返回的后台 job id；收尾先 job_kill <job-id>（工具调用），否则端口轮询只会空等 15 秒
for i in $(seq 1 15); do lsof -ti :3099 >/dev/null 2>&1 || break; sleep 1; done
if lsof -ti :3099 >/dev/null 2>&1; then echo '端口仍未释放：先查进程/job_kill，不要直接删目录'; fi
agent-browser --session "$AGENT_BROWSER_SESSION" close
mkdir -p /tmp/dsh-verify-553-evidence && cp -R "$H/shots" /tmp/dsh-verify-553-evidence/ 2>/dev/null || true
rm -f "$H/.credentials.yaml" && rm -rf "$H"
lsof -ti :3099 || echo '3099 已释放'
ls -d "$H" 2>&1 || echo '隔离目录已删除'
ls -la "$H/.credentials.yaml" 2>&1 | grep -q 'No such file' && echo '隔离凭据已删除' || echo '警告：隔离凭据仍存在'
ps aux | grep '[d]sh --profile minverify' | wc -l
pgrep -fl 'choose folder' || echo '无原生目录对话框进程'
agent-browser doctor | tail -5
```
