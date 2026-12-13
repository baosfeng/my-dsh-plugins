# 发版前人工自测清单 — dsh-my-notify@0.4.6

- 本次发版内容（0.4.5 → 0.4.6，DSH 0.3.0-rc.1 适配）：
  1. 设置页 `settings.plugins.tab` → `settings.section`（id `notify-settings` / order 91 / 标题「通知」）——设置面板一级导航出现，插件管理器对应 bundle 页也能进入
  2. `/notify/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`）：`POST /notify/api/trigger` 等本机 / cron / CI / 其他插件直连不再是 401；鉴权仍由插件 loopback 信任围栏（+ 可选 `apiToken` / `x-notify-token`）承担
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`（需允许通知权限，或准备好 toast 兜底路径）
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有 `notify` 行；带 `disabled: true` 时不运行，设置分区不出现、trigger 404）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**；在页面上先点一次（浏览器自动播放策略要求用户交互后提示音才响）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-notify --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「通知」分区；单页「事件 → 文案 → 飞书卡片 → 送达」四段内容完整（五事件 tabs、标题/正文 + 变量 chips、卡片预览、开关），不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「通知提醒 (dsh-my-notify)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：本机 trigger 能推出一条通知；真实 ask / 会话结束能触发对应通知
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置面板、编辑一次模板、触发一次通知，DevTools Console 无插件相关未捕获报错（EventSource `/notify/api/stream` 无重连风暴）
- [ ] ⑤ **本机直连不是 401**：`curl -s -o /dev/null -w '%{http_code}' -X POST 'http://127.0.0.1:<port>/notify/api/trigger' -H 'content-type: application/json' -d '{"title":"自检","body":"trigger 直连"}'` 返回 200（不是 401；401 = 本批匿名路由未生效）

## 功能级验证项（逐条勾选）

- [ ] **本机 trigger 端到端**：上面那条 curl 发出后，页面立即出现 toast（标题「自检」/ 正文「trigger 直连」），系统通知与提示音按当前设置决定；若配置了 `apiToken`，不带 `x-notify-token` 应被拒、带上正确 token 成功
- [ ] **自动事件**：真实跑一轮对话到结束 → 出现 `end` 通知；让 agent 调一次 `ask_user_question` → 出现 `ask` 通知；两者标题正文按模板渲染、变量正确替换
- [ ] **设置页编辑生效**：改 toast 位置 / 时长 / 最大堆叠并保存 → 下一次通知立即按新值表现；五事件 tabs 里改一条标题模板 + 插入变量 chips，保存后触发对应事件确认文案变化；飞书卡片设计器点预览能出卡（`POST /notify/api/preview` 返回 200）
- [ ] **配置落盘**：保存后 profile 的 `cordis.patch.yml` 中 notify 行 `config` 更新、其他行与手写键原样保留；刷新页面回读一致；重启实例后配置仍在（webhooks 失败记录在 `<profile>/notify-webhooks.json`）
- [ ] **多标签页与去重**：同一会话开两个浏览器标签页，触发一条通知 → 只弹一次（另一页只收到帧），提示音不重复；同类事件在 `dedupeMs` 内不重复提醒

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据（如真实飞书 / 企微 / 钉钉 webhook 地址）/ 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
