# 发版前人工自测清单 — dsh-my-context@0.1.12

- 本次发版内容（0.1.11 → 0.1.12，DSH 0.3.0-rc.1 适配）：
  1. 事件监听 / 路由 / 卸载冲刷统一走 dsh-shared `rootContext(ctx)` 注册到常驻 root：cordis 4.2 把 `ctx.root` 改成符号键，直接读旧属性会抛 `cannot get property "root" without inject`，插件 entry 不激活、`/context/api` 恒 404
  2. `/context/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机 / 浏览器直连不被宿主鉴权挡住；鉴权仍由插件 loopback 信任围栏承担
  3. 本插件**不注册设置页**（无 `settings.section`，历史也没有旧 `settings.plugins.tab`）：预算 / 阈值在侧边栏面板内编辑，本清单按此判定
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有本插件行；带 `disabled: true` 时不运行，页签与 API 都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（rootContext / 路由注册改动不热更新）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-context --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（本插件不适用，按“无残留”判定）**：本插件不注册 `settings.section` —— 设置导航中**不应出现**「上下文透镜」的空白 / 残留分区；原入口仍是侧边栏「上下文透镜」页签
- [ ] ② **插件管理器 bundle 页**：本插件无 `plugins.bundle.config` 配置位——插件详情页**不出现**空白配置块 / 串台到别的插件
- [ ] ③ **插件原有功能**：侧边栏「上下文透镜」页签可打开，概览卡 / 构成条 / 请求记录 / 预算设置与告警都正常
- [ ] ④ **浏览器 Console 无未捕获异常**：打开页签、切会话、改一次预算并保存，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401（也不是 404）**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/context/api/status'` 返回 200；401 = 匿名路由未生效，404 = rootContext 注册修复未生效

## 功能级验证项（逐条勾选）

- [ ] **统计与缓存命中率**：跑一轮真实模型会话后，概览卡 token 用量 / KV 缓存命中率 / 上下文占用进度条更新（面板可见时 5s 轮询），数值不是 0 或占位
- [ ] **构成与请求记录**：构成条按 system / tools / user / inject / assistant / tool 六类拆分；请求记录逐条出现，点开能看到该次请求的快照
- [ ] **预算治理**：面板把 `perTurn` 改成一个小值、`mode` 选 `deny` 保存 → `/context/api/status` 回读一致；再跑一轮触发超限时应优雅结束本轮（blocked）并在告警列表留一条；改回 0 / warn 后恢复正常
- [ ] **溢出预警**：把 `warnThreshold` / `alertThreshold` 调低保存 → 进度条按分级变色、溢出预警列表出现记录（同一会话同一级别 60s 内不重复）
- [ ] **落盘与重启恢复**：`$DSH_HOME/context/context.json` 有本次会话数据；重启实例后面板统计仍可读、无重复写、路由仍 200

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
