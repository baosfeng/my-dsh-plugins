# 发版前人工自测清单 — dsh-my-guardian@0.4.13

- 本次发版内容（0.4.12 → 0.4.13，DSH 0.3.0-rc.1 适配）：
  1. 常驻 root 改走 dsh-shared `rootContext(ctx)`：cordis 4.2（0.3.0-rc.1 起）把 `ctx.root` 改成符号键 `Symbol.for('cordis.root')`，直接读旧属性会抛 `cannot get property "root" without inject`。本插件曾表现为 fiber 显示 ACTIVE 但 `applyInner` 未执行——`/guardian/api` 404、`$DSH_HOME/guardian/` 不生成（被外层 try/catch 吞掉的静默降级）
  2. `/guardian/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机直连不再是 401；鉴权仍由插件 loopback 信任围栏承担
  3. 本插件**不注册设置页**（无应用层配置项，历史也没有旧 `settings.plugins.tab`）：安全模式在侧边栏面板内开关，本清单按此判定
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有本插件行；带 `disabled: true` 时不运行，页签与 API 都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（rootContext / 路由注册改动不热更新）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-guardian --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（本插件不适用，按“无残留”判定）**：本插件不注册 `settings.section` —— 设置导航中**不应出现**「插件守护」空白 / 残留分区；原入口仍是侧边栏「插件守护」页签
- [ ] ② **插件管理器 bundle 页**：本插件无 `plugins.bundle.config` 配置位——插件详情页**不出现**空白配置块 / 串台
- [ ] ③ **插件原有功能**：侧边栏「插件守护」页签可打开，状态列表 / 失败分类徽标 / 重试 / 移除 / 安全模式开关都正常
- [ ] ④ **浏览器 Console 无未捕获异常**：打开页签、刷新状态、开关一次安全模式（测完关回），DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401（也不是 404）**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/guardian/api/state'` 返回 200；401 = 匿名路由未生效，**404 = 本批 rootContext 修复未生效**

## 功能级验证项（逐条勾选）

- [ ] **状态文件**：`$DSH_HOME/guardian/state.json` 存在且可读；在面板上做一次操作（重试 / 移除或开关安全模式）后文件内容随之变化；重启实例后候选 / 已转正清单与失败次数保持
- [ ] **诊断面板**：状态列表区分「运行中 / 待加载 / 失败 ×N / 冻结」，失败条目带失败类型徽标（依赖缺失 / 版本不满足 / 代码错误 / 其他）与错误详情；冻结项点重试可解除
- [ ] **安全模式**：面板打开安全模式 → `state.json` 的 `safeMode` 变 true，候选 / 已转正插件不加载（**会停掉插件，测完务必关回并重启**）；关回后插件恢复
- [ ] **启动预检**：`$DSH_HOME/guardian/startup-issues.json` 按名册生成（无问题则无内容）；有问题时在面板「最近事件」置顶展示，且不阻断启动
- [ ] **API 快照**：`curl -s 'http://127.0.0.1:<port>/guardian/api/state'` 返回的 `startupCheckedAt` 非空，`staged / promoted / safeMode` 字段与面板一致

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 「往 `cordis.staged.json` 写候选 → 自动热挂载 / 转正」属有风险的写操作，本次未列为必测项；如需验证请先备份候选文件
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
