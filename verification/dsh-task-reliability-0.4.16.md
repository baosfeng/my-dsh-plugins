# 发版前人工自测清单 — dsh-task-reliability@0.4.16

- 本次发版内容（0.4.15 → 0.4.16，issue #553）：
  1. `isOutputTruncated()` 判定半句前剥离末行尾部 markdown 强调记号（`*` / `_` / `~` / 反引号），完整加粗收尾不再误判截断
  2. 救场文案按实际命中分支区分：输出长度上限 / 异常中断 / 末行疑似未收句
- 验证环境：DSH_HOME=`/tmp/dsh-verify-553`（已验证后清理）/ 端口 3099 / 浏览器 agent-browser 独立会话（Chrome for Testing 152）
- 极简实例：`dsh 0.4.0-rc.1` shipped `web` 模板（仅 `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`）+ 唯一自研插件 `dsh-task-reliability`（link 主工作区 commit 25b92403，含 #553）；另加载当前 desktop profile 的 `llm-pi-ai` provider 配置（ez-look / ollama / open-design / design）
- 真实模型：`ollama / deepseek-v4.1-flash:1214`（当前生产 provider 模型）与默认 `DeepSeek-V4.1-Flash`
- 待验插件处于启用态：是
- 验证执行者：agent 按用户要求在隔离实例完成全流程盲测（非用户本人手点）
- 证据截图：`/tmp/dsh-verify-553-evidence/shots/`（01–09）

## 功能级验证项（逐条勾选）

- [x] **#553 核心回归（加粗收尾不误报）**：两个真实会话（默认 provider 与 ollama 当前 provider）的助手回复末行均以 `**……。**` 加粗收尾（DOM `<strong>` 存在），GUI 与会话中无【回合输出未完成】注入（截图 02）
- [x] **疑似未收句仍救场 + 文案分支**：模型末行输出无标点长句 → 自动注入「【回合输出未完成】检测到你上一回合回复的末行疑似未收句，输出可能未完成…」，不含「达到输出长度上限」；随后模型说明输出完整并结束（flags: rescue=true / incompleteText=true / maxTokensClaim=false，截图 03）
- [x] **当前 provider 加载**：模型选择器出现 ez-look `deepseek-flash`、ollama `deepseek-v4.1-flash:1214`、open-design `deepseek-v4.1-flash-1214`、design `deepseek-v4.1-flash`；用 ollama 模型完成真实对话
- [x] **插件 UI**：右侧边栏「任务可靠性」页签可打开；三开关 / 注册任务 / 活动任务 / 待确认问题渲染正常，无插件相关未捕获异常（截图 04、05）
- [x] **`/task` 命令**：返回任务可靠性状态；`/task register 盲测验证任务` 返回已注册 task-deaf7f0ff32c，面板显示「活动任务 进行中」
- [x] **设置保存与落盘**：设置 → 任务可靠性将「最大重试次数」3 改为 5 保存，profile `cordis.patch.yml` 写入 `retryMax: 5`；重启实例后回读为 5、截断救场开关保持开启（截图 06、07、08）
- [x] **本机 API**：`GET /task-reliability/api/info` 返回 200，value 含 taskCount / activeCount / questionCount 等
- [x] **重启恢复**：`task-reliability.json` 为合法 JSON（1 个 active 任务）；重启后 API `taskCount=1, activeCount=1`，面板显示「进行中 盲测验证任务 继续 1 次」（截图 09）
- [x] **刷新浏览器**：client bundle 重载正常，任务可靠性页签仍在；Console 无插件相关未捕获报错

## 未验证项与环境限制

- 真实 max-tokens 截断端到端未触发（提示词无法可靠制造 max-tokens 结束）；「输出长度上限」文案分支与 error 分支由单测断言覆盖（`test/rescue.mjs`）
- Console 存在 1 条宿主错误：`Error: cannot get required service "remote" in inactive context at ModelsSettingsStore.read`（官方模型设置页在极简 web 模板缺 remote 服务，与 dsh-task-reliability 无关；插件相关报错 0）
- 极简 profile 未装载其它自研插件与桌面专属插件，本次未验证插件间联动
- 隔离环境已清理：3099 端口释放、`/tmp/dsh-verify-553` 删除、无残留 dsh 进程 / 原生目录对话框
