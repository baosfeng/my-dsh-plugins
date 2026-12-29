# dsh-task-reliability

**dsh-task-reliability**：DSH 任务可靠性保障——模型超时/请求失败自动重试、任务未完成自动继续、思考重复检测干预、休眠/重启与锁屏后任务恢复、ask 超时自动继续、输出截断自动补完、独立完成度校验 agent、自主决策模式（出行防中断）与远程触发接口。

![任务可靠性面板](https://unpkg.com/dsh-task-reliability/assets/screenshot-panel.png)

## 功能

- **任务注册表**：手动注册（面板 / API / `/task`）或自动跟踪（开启 tracking 后，会话存在活动 goal 时保守登记），持久化到 `$DSH_HOME/task-reliability.json`（未设 `DSH_HOME` 时 `~/.dsh/task-reliability.json`；原子写 + 防抖）。
- **超时/失败自动重试**：监听 `agent/request-finish`，只处理失败结束原因（`reason.kind` 为 `error` / `aborted`），按 `reason.failure.code` 匹配瞬态失败（默认码集：TIMEOUT / ETIMEDOUT / ECONNRESET / ECONNABORTED / STREAM_IDLE_TIMEOUT / TRANSPORT / NETWORK / SERVER / RATE_LIMIT / EMPTY_RESPONSE），指数退避（上限 30s）+ 每会话 60s 窗口内次数上限；其余结束原因与失败委托 `next()`。
- **任务自动继续**：回合即将结束时若存在活动任务则注入继续指令，带防死循环护栏（每任务循环上限 / 冷却 / 每分钟动作数全局上限 / abort 检查）。
- **输出截断自动补完**：普通对话回合因输出上限或异常中断且输出不完整时自动注入继续指令（受每会话上限 + 冷却约束；用户主动停止不自动继续）。完整性用启发式判定（未闭合代码围栏 / `$$` 公式 / 表格，或结尾停在半句；判定前先剥离末行尾部的 markdown 强调记号 `**` / `_` / `~~` / 反引号，避免完整加粗收尾被误报——issue #553）；`finishReason = max-tokens` 且会话 todo 清单仍有未完成项时也补完。回合以 error 结束（不触发 turn-stopping）由 `agent/error` 标记 + `agent/status` idle 事后 followup 补完。注入文案按实际命中分支区分（输出长度上限 / 异常中断 / 末行疑似未收句）。
- **完成度校验 agent**：开启校验模式后，会话结束时用独立 agent 判断任务是否真正完成，未完成自动唤醒继续（带校验结论），校验次数达上限标记任务失败。
- **死循环干预（三类）**：**思考重复**（reasoning 段落 n-gram 相似度，默认阈值 0.8、连续 3 段）终止循环回合并注入分级打断指令；**工具调用循环**（同工具同参连续 3 次，或窗口内首尾序列重复，默认窗口 4）直接抛错中断回合，只读/轮询类工具默认不纳入检测；**无进展循环**（连续 3 轮无新增产出）注入打断指令。每会话干预次数有上限，超限放弃并记日志。
- **休眠/重启/锁屏恢复**：启动后延迟 `resumeGraceMs`（默认 2s）扫描活动任务，经 `agents.resume` 恢复会话并注入继续指令（`resumeAt` 幂等）；停滞看门狗定期扫描长时间无进展的任务（锁屏/休眠/断网）自动唤醒，无需重启 DSH。
- **ask 超时自动继续**：`ask_user_question` 长时间无响应（非自主决策模式默认 30 分钟）自动降级——记录待确认问题 + 注入继续指令 + 返回模拟回答（有选项则选第一个），任务不挂起；超时后用户迟到提交的回答不会被静默丢弃，会写入待确认列表并注入「用户已回答」提示。
- **自主决策模式**：出行模式拦截 `ask_user_question` 自动决策，问题收集到待确认列表供回来批量回答，审批策略切换为自动批准；支持全局开关与会话级开关（`sessionAutopilot`）。`autopilotGraceMs` > 0（默认 20s）时不立即拦截，ask 先正常展示给用户，缓冲期过后才自动决策。
- **远程触发接口**：`POST /task-reliability/api/trigger` 支持注册任务 / 切换模式 / 回答待确认问题 / 查询状态；另有 `GET info|tasks|questions|config`、`POST tasks`、`POST tasks/<id>/{done,pause,resume,delete}`、`POST questions/<id>/answer`、`POST|PUT config`。
- **/task 斜杠命令**：`/task` 查看状态、`/task continue` 继续活动任务、`/task answer <id> <text>` 回答待确认问题、`/task autopilot on|off` 切换自主决策、`/task register <描述>` 注册任务。
- **审计与状态上报**：干预 / ask 决策 / 救场 / 校验 / 恢复等关键动作以结构化事件 `task-reliability/*` 发出（best-effort，失败静默），由 dsh-my-observability 采集进审计时间线；同时响应 `plugin:status-query`，返回任务总数 / 活动任务数与最近动作，供其 `/observability/api/plugin-status` 汇总。

## 安装

> 🎨 **插件列表页显示**：本插件在 **设置 → 插件** 列表里带多色图标、中文名称与中文介绍（`package.json` 的 `icon` + `locale/{zh,en}.json`，宿主据此渲染）。

> 💡 **npm 安装（普通用户推荐）**：`dsh plugin --profile web add dsh-task-reliability --trust-lockfile`——无需克隆本仓库；依赖 `dsh-shared` 随 npm 自动安装。link 方式供本仓库开发者使用。

```bash
dsh plugin --profile web add link:<本目录绝对路径>
```

## 使用

- 入口：右侧栏「➕ 新标签页」（guide）菜单 → **任务可靠性**。本插件**不会自动打开**页签（`dsh-file-activity` 是「会话首次自动打开」，两者行为不同）。
- 面板（id `dsh-task-reliability`，kind `task-reliability:panel`，指南页 order 70）：注册任务（描述 + direct/verify 模式）、切换「自动跟踪」/「完成度校验」/「自主决策」开关、对任务执行 done / pause / resume / delete、回答待确认问题；页签可见时每 6s 轮询 info / tasks / questions，隐藏时暂停。
- 页签不出现时先查禁用位，见下「看不到「任务可靠性」页签？」。

远程触发示例：

```bash
curl -X POST http://127.0.0.1:3080/task-reliability/api/trigger \
  -H "Content-Type: application/json" \
  -d '{"action":"mode","autopilot":true}'
```

## 看不到「任务可靠性」页签？

页签不出现有两种原因，按顺序自查：

1. **插件被禁用**（最常见）。被禁用的插件「被加载但不运行」——client bundle 不进 manifest、页签不出现、**且没有任何报错**。查两处禁用来源：

```bash
grep -A1 'id: task-reliability' ~/.dsh/profiles/<profile>/cordis.patch.yml
cat ~/.dsh/profiles/<profile>/.dsh-market/state.json
```

出现 `disabled: true`（或出现在 disabled 列表里）→ 在「设置 → 插件」里把它打开。

2. **插件已启用，但页签不会自动打开**：右栏顶部「➕ 新标签页」→ 任务可靠性。

另外，会话里输入 `/task` 可确认插件是否加载：没有这个命令 = 插件没加载（安装未生效 / 被禁用 / 宿主过旧）。

## 配置

设置页 **设置 → 插件 → 任务可靠性** 页签可可视化编辑其中多数配置（重试、循环、落盘、看门狗、自主决策、救场分组），点「保存」即 `PUT /task-reliability/api/config` → 写入 profile 的 `cordis.patch.yml` 并热重载生效。其余字段仍在 `cordis.patch.yml` 手写。

- `apiToken`（空）：远程接口令牌；配置后 trigger / mode / answer 需带 `x-task-reliability-token` 头。
- `retryMax`（3）/ `retryBaseMs`（1000）/ `retryableCodes`：重试次数上限、指数退避基数、触发重试的错误码集合（数组，空数组回退默认码集）。
- `maxLoop`（8）/ `steerCooldownMs`（8000）/ `rateMaxActions`（12）：每任务自动继续上限、两次继续最小间隔、每分钟动作数全局上限。
- `maxVerify`（3）：每任务完成度校验次数上限。
- `rescueOnTruncation`（true）/ `rescueMaxPerSession`（2）/ `rescueCooldownMs`（30000）：截断自动补完开关、每会话上限、间隔。
- `askTimeoutMs`（1800000，0=禁用）：ask 超时后记录待确认问题 + 注入继续指令 + 模拟回答。
- `watchdogIntervalMs`（300000，0=禁用看门狗）/ `stallTimeoutMs`（600000）：停滞看门狗检查间隔、停滞判定阈值。
- `autopilot`（false）/ `autopilotGraceMs`（20000）：自主决策默认开关与缓冲（0 = 立即拦截）。
- `saveDebounceMs`（500）/ `resumeGraceMs`（2000）：状态落盘防抖窗口、启动后延迟恢复时间。
- 死循环检测：`repeatSimThreshold`（0.8，取值须在 0~1 开区间）/ `repeatConsecutive`（3）/ `repeatMaxPerSession`（3）/ `toolLoopConsecutive`（3）/ `toolLoopWindow`（4）/ `toolLoopReadonlyTools`（在默认只读工具集上追加）/ `noProgressRounds`（3，0=禁用）。
- 可选通知：`notifyOnLoop`（false）/ `notifyUrl`（空）：检测到循环时向给定 URL POST 一条通知（best-effort，典型用途是 dsh-my-notify 的 trigger 接口）。

## 安全

所有 `/task-reliability/api/*` 路由先过 loopback 信任围栏，非本机来源一律 403；配置 `apiToken` 后远程动作（trigger / mode / answer）额外要求 token 头。

## 相关文档

→ [任务可靠性模块文档](../../docs/任务可靠性/概述.md)
