# 发版前人工自测清单 — dsh-my-guardian@0.4.15

- 本次发版内容（0.4.14 → 0.4.15，DSH 0.4.0-rc.1 适配）：
  1. timer 服务键迁移到 `std:timer`：局部 inject 自动探测新键 `['loader', 'std:timer']`，timer 读取走 `ctx.std.timer` / `ctx.get('std:timer')`
  2. 旧宿主回退：服务探测不到 `std:timer` 时仍使用 `['loader', 'timer']` 与 `ctx.timer`
  3. 宿主事件契约 fixture 重新取证到 DSH 0.4.0-rc.1（新增 `workspace/session-deleted`、`worktree/session-changed`，本插件监听事件仍在）
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（本插件当前未安装到 desktop profile，需在隔离 profile 安装并启用；profile bundles 或 `cordis.patch.yml` 有本插件行且未 disabled）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（局部 inject 的服务键探测改动不热更新）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-guardian --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **0.4 启用不退化（核心回归点）**：隔离 profile 启用 guardian 后冷启动，日志无 `cannot get required service "std:timer"` / `timer` 相关报错，guardian entry 为 active
- [ ] ② **定时轮询生效**：guardian 初始化后 4s 轮询正常（`std.timer.interval` 生效）；向 `cordis.staged.json` 写入候选条目后能被扫描到（无 fs.watch 时靠该轮询）
- [ ] ③ **watchdog 自保护**：启动不因 guardian 失败；staged 候选加载失败进入隔离/冻结
- [ ] ④ **插件原有功能**：侧边栏「插件守护」页签可打开，状态列表 / 失败分类徽标 / 重试 / 移除 / 安全模式开关都正常
- [ ] ⑤ **本机 API 可用**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/guardian/api/state'` 返回 200（非 401/404）
- [ ] ⑥ **浏览器 Console 无未捕获异常**：打开页签、刷新状态，DevTools Console 无插件相关未捕获报错

## 功能级验证项（逐条勾选）

- [ ] **状态文件**：`$DSH_HOME/guardian/state.json` 存在且可读；重启实例后候选 / 已转正清单与失败次数保持
- [ ] **安全模式**：面板打开安全模式 → `state.json` 的 `safeMode` 变 true，候选 / 已转正插件不加载（测完务必关回并重启）；关回后插件恢复
- [ ] **启动预检**：`$DSH_HOME/guardian/startup-issues.json` 按名册生成（无问题则无内容）；有问题时在面板「最近事件」置顶展示，且不阻断启动

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
