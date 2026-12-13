# 发版前人工自测清单 — dsh-my-observability@0.4.2

- 本次发版内容（0.4.1 → 0.4.2，DSH 0.3.0-rc.1 适配）：
  1. 设置页 `settings.plugins.tab` → `settings.section`（id `dsh-my-observability-settings` / order 92 / 标题「可观测性」）——设置面板一级导航出现，插件管理器对应 bundle 页也能进入
  2. `/observability/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机 / 浏览器直连不被挡住；鉴权仍由插件 loopback 信任围栏承担
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有 `observability` 行；带 `disabled: true` 时不运行，设置分区 / 页签 / 审计落盘都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-observability --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「可观测性」分区；内容完整——`aiReview` 开关 + `aiTimeoutMs` 输入 + 保存按钮 / 状态提示，不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「可观测性 (dsh-my-observability)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：侧边栏「资源监控」与「Git 工具」两个页签都能打开，审计落盘与查询正常
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置面板、改一次配置保存、打开两个页签，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/observability/api/status'` 返回 200（不是 401；401 = 本批匿名路由未生效）

## 功能级验证项（逐条勾选）

- [ ] **设置保存与落盘**：把 `aiTimeoutMs` 改成 30000 保存 → `PUT /observability/api/config` 200；profile 的 `cordis.patch.yml` 中 observability 行 `config` 更新、**其他手写键原样保留**；刷新页面回读一致；输入非法值（负数 / 非数字）不会写坏配置
- [ ] **资源监控页**：审计文件大小、写入速率、本进程 CPU / 内存、告警列表都有值且随 15s 轮询变化；面板隐藏时轮询暂停（Network 面板无持续请求）
- [ ] **审计查询 API**：`/observability/api/sessions` 列出会话（含可读标题）；`/observability/api/events?sessionId=<id>&type=&limit=50` 返回时间轴事件；`/plugin-status` 能逐个聚合插件状态（至少部分插件不是 `timeout` / `no-response`）
- [ ] **Git 工具**：输入本机仓库路径 → 显示分支、暂存 / 未暂存计数、工作区与暂存区 diff；「提交前审查」对含密钥 / 调试残留 / TODO 的 diff 给出 error / warning / info 分级（AI 审查不可用时自动降级为规则引擎，不报错）
- [ ] **重启恢复**：重启实例后 `$DSH_HOME/observability/audit.jsonl` 的历史事件仍可查询（会话列表与事件数不清零、无重复）

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 「写放大 / 关键阈值连续超限 → 看门狗暂停落盘 + degraded 标记」需要构造持续超限负载，本次未列为必测项；如需验证单独准备压测数据
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
