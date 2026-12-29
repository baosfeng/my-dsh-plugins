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
