# 发版前人工自测清单 — dsh-task-reliability@0.4.14

- 本次发版内容（0.4.13 → 0.4.14，DSH 0.3.0-rc.1 适配）：
  1. 设置页 `settings.plugins.tab` → `settings.section`（id `task-reliability-settings` / order 92 / 标题「任务可靠性」）——设置面板一级导航出现，插件管理器对应 bundle 页也能进入
  2. 路由注册改走 dsh-shared `rootContext(ctx)`：cordis 4.2 把 `ctx.root` 改成符号键，直接读属性会抛 `cannot get property "root" without inject`，`/task-reliability/api` 注册后静默 404
  3. `/task-reliability/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机 trigger 直连不再是 401；鉴权仍由插件 loopback 信任围栏 + `apiToken` 承担
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有本插件行；带 `disabled: true` 时不运行，设置分区 / 页签 / API 都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（rootContext / 路由注册改动不热更新）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-task-reliability --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「任务可靠性」分区；内容完整——重试 / 循环 / 落盘 / 看门狗 / 安全（autopilot、apiToken）/ 救场六组表单 + 保存按钮，不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「任务可靠性 (dsh-task-reliability)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：侧边栏「任务可靠性」页签可打开，任务列表 / 待确认问题 / 模式切换正常；`/task` 命令可用
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置分区、改一个字段保存、打开侧边栏页签，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401（也不是 404）**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/task-reliability/api/info'` 返回 200；401 = 匿名路由未生效，**404 = rootContext 注册修复未生效**

## 功能级验证项（逐条勾选）

- [ ] **设置保存与落盘**：把 `retryMax` 改成 5 保存 → 配置端点 200；profile 的 `cordis.patch.yml` 中对应行 `config` 更新、其他手写键原样保留；重启后回读一致；输入非法值（负数 / 字符串）回退默认且不写坏配置
- [ ] **侧边栏页签**：任务列表显示已注册 / 自动跟踪的任务及状态；待确认问题列表可见；`autopilot` 模式切换后徽标与行为同步（全局开关与会话级开关都试一次）；暂停 / 恢复 / 完成操作生效
- [ ] **本机 trigger 直连**：`curl -s -o /dev/null -w '%{http_code}' -X POST 'http://127.0.0.1:<port>/task-reliability/api/trigger' -H 'content-type: application/json' -d '{"action":"status"}'` 返回 200（非 401/404）；配置 `apiToken` 后不带 `x-task-reliability-token` 的动作被拒、带上成功
- [ ] **/task 命令**：`/task` 查看状态、`/task register 自测任务` 注册、`/task autopilot on` / `off` 切换，各返回预期结果；`/task answer <id> <text>` 能回答待确认问题
- [ ] **落盘与重启恢复**：`$DSH_HOME/task-reliability.json` 原子写（文件始终是合法 JSON、无半截内容）；重启实例后任务与待确认问题恢复，`resumeGraceMs` 后活动任务自动继续（无活动任务时静默）

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 休眠 / 锁屏 / 断网后的看门狗唤醒、输出截断自动补完、死循环干预需要专门的耗时场景，本次未列为必测项；如需验证请单独构造会话
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
