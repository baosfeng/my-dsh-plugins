# 发版前人工自测清单 — dsh-my-memory@0.7.2

- 本次发版内容（0.7.1 → 0.7.2）：
  1. 五个 system prompt section 使用中文 replacement 前言（覆盖宿主英文 `The following replaces...`）
  2. 全局记忆与 agent 记忆按会话首次组装冻结快照并落盘（旧会话不因记忆写入被追加 system 更新，新会话读新内容）
  3. 撤回语言锚点「每步重申」（第 N 次重申 + 时间戳），文本恢复恒定
  4. 语言锚点改为静态首尾双注入：`dsh-my-memory:language-anchor-prefix`（order -1200）+ `dsh-my-memory:language-anchor`（order 10230）
  5. agent 记忆注入缓存按项目前缀分键，异常回退按 cwd 隔离
  6. 修复全新 DSH_HOME 首启：等提示词种子就绪后再注册 section（`Cannot read properties of undefined (reading 'list')`）
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__` / 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-memory --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **语言锚点位置**：新建会话的首条 system prompt 里，「## 输出语言规则」同时出现在最前（先于 `You are an AI agent...`）与最末（`dsh-my-memory:ptc-declaration` 之后）；只有这两个锚点，不随每步变化
- [ ] ② **不再每步追加锚点**：长会话跑多步后，日志里没有新的 `dsh-my-memory:language-anchor` system 更新（对比修复前每步一条 409 字符「第 N 次重申」）
- [ ] ③ **记忆不广播**：在会话中途修改全局记忆 / agent 记忆，当前会话后续步骤没有 `dsh-my-memory` / `dsh-my-memory:agent-memory` system 更新；新会话能读到新内容；同一会话重启续跑仍是旧快照
- [ ] ④ **提示词更新前言为中文**：若发生 section 更新，显示的是「以下内容替换早先来自 … 的指令。」而不是英文模板
- [ ] ⑤ **跨项目隔离**：同时打开两个项目的会话，agent 记忆只含「全局层 + 本项目」条目，不出现另一个项目的记忆
- [ ] ⑥ **全新 DSH_HOME 首启**：空目录第一次启动不报 `Cannot read properties of undefined (reading 'list')`，首条 system prompt 已含全局提示词与语言锚点

## 功能级验证项（逐条勾选）

- [ ] 设置 → 记忆：三个 tab（全局记忆 / 全局提示词 / Agent 记忆）可切换、内容完整
- [ ] 新增 / 编辑 / 删除记忆与提示词走确认弹层；重启实例后条目仍在（`$DSH_HOME/memory.json` / `memory/prompts.json`）
- [ ] 全局提示词修改后**新会话**生效；停用 / 删除即不注入；内置「中文思考」删除后不复活
- [ ] 浏览器 DevTools Console 无插件相关未捕获异常

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 说明：agent 侧做过的取证（极简 DSH 三组位置对照、真实 1214 调用、HMR 后主会话日志）记录在 `tmp/dsh-minimal-language-anchor-test-2026-12-20.md`；**没有**代跑真实浏览器走查，上面勾选项留待用户本人确认。
