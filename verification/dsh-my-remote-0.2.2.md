# 发版前人工自测清单 — dsh-my-remote@0.2.2

- 本次发版内容（0.2.1 → 0.2.2，DSH 0.3.0-rc.1 适配）：
  1. `/remote/api` 与 `/remote/settings/api` 显式 `auth: 'anonymous'`：宿主 0.3.0 的 `WebRoute.auth` 缺省 `required`，升级后本机 cron / 外部客户端 / IM 中转调用会**全 401**（0.2.x 宿主无此字段、路由默认放开），本版把契约恢复为「外部客户端直连」；鉴权仍由 `apiToken`（`x-remote-token`）+ loopback 信任围栏 + 指令白名单承担
  2. 路由注册改走 dsh-shared `rootContext(ctx)`：cordis 4.2 把 `ctx.root` 改成符号键，直接读旧属性会抛 `cannot get property "root" without inject`，导致 `/remote/api` 恒 404
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有 `remote` 行；带 `disabled: true` 时不运行，设置分区不出现、API 404）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（server 路由 / rootContext 改动不热更新）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-remote --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「远程控制」分区；内容完整——`apiToken`（密码型、已配置时提示留空不修改）、`askTimeoutMs` / `approvalTimeoutMs`、`webhooks[]` 列表增删改，不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「远程控制 (dsh-my-remote)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：外部通道下发 ask / approval / end 事件、远程提交 answer / approve / continue 指令、状态查询与审计
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置面板、保存一次配置，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401（本批最核心回归）**：下面三条都应为 200，任一 401 = 本批 `auth:'anonymous'` 未生效
- [ ] ⑤-a `curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/remote/api/info'` → 200（修复前为 401）
- [ ] ⑤-b `curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/remote/settings/api/settings'` → 200
- [ ] ⑤-c `curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/remote/api/status'` → 200

## 功能级验证项（逐条勾选）

- [ ] **设置页保存与回写**：改 `askTimeoutMs` 保存 → profile 的 `cordis.patch.yml` 中 remote 行对应键更新、**其他行与手写 `headers` 等键原样保留**；刷新页面值回读一致；`apiToken` 留空保存不修改原值、填入新值后输入框仍是密码型且不回显原文
- [ ] **状态快照**：`curl -s 'http://127.0.0.1:<port>/remote/api/status'` 返回活动会话 / 待回答 ask / 待批准 approval 快照；有真实 ask 或 approval 等待时，对应条目出现在快照里
- [ ] **token 门禁**：在设置页配置 `apiToken` 后，`POST /remote/api/command` 不带 `x-remote-token` → 被拒（非 200），带正确 token → 200；`GET /remote/api/audit` 能看到鉴权失败与已执行指令两条审计记录
- [ ] **远程指令闭环（需真实会话）**：制造一次真实 ask 等待，用 curl 提交 `answer` → agent 立即收到答案并继续执行；对 approval 提交 `allowed-once` / `rejected` → 等待方按预期放行 / 拦截；`continue` 向活体会话注入消息成功（会话已结束应回 400）
- [ ] **重启后路由不 404**：重启宿主后**不做任何页面操作**，直接 curl `/remote/api/info` 仍 200（验证 rootContext 注册修复，而不是靠浏览器刷新补齐）

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据（真实 IM / 中转 webhook 地址、手机端）/ 主动跳过的项（没跑过的不要写成通过）
- 出站 webhook 的下行帧实收需要外部接收端；没有接收端时该项记「未验证」，不要写成通过
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
