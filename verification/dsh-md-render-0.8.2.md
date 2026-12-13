# 发版前人工自测清单 — dsh-md-render@0.8.2

- 本次发版内容（0.8.1 → 0.8.2，DSH 0.3.0-rc.1 适配）：
  1. 设置页 `settings.plugins.tab` → `settings.section`（id `md-render-settings` / order 90 / 标题「渲染」），同时保留 `plugins.bundle.config`（key = `dsh-md-render`）追加并存，两个入口共用同一视图
  2. `/md-render/api` 与 `/md-render/assets` 的路由注册改走 dsh-shared `rootContext(ctx)`：cordis 4.2 把 `ctx.root` 改成符号键，直接读旧属性会抛 `cannot get property "root" without inject`
  3. `/md-render/api` 路由显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机直连不再是 401；assets 仍走浏览器会话
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有 `md-render` 行；带 `disabled: true` 时不运行，设置分区与渲染增强都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**（assets 白名单在 host 半模块加载时固定，只刷新浏览器不够）
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-md-render --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「渲染」分区；顶部「渲染 / 关于」双 tab 可切换；渲染 tab 下 markdown / 思考 / mermaid 三组共 7 个开关齐全（整段复制、围栏块渲染总开关、上下文块渲染、语言推断、思考块默认展开、mermaid 提示注入、图表渲染），不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → `dsh-md-render` 详情页（page 视图）能进入同一设置；列表/摘要视图不出现空白配置块（`view: 'summary'` 返回 null）
- [ ] ③ **插件原有功能**：会话里的围栏代码块由插件自研渲染器接管（带语言胶囊与高亮），mermaid 围栏块渲染为图表卡片
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置面板、改开关保存、渲染一段含代码块 + mermaid 的消息，DevTools Console 无插件相关未捕获报错；Network 里四个 assets（marked / highlightjs / mermaid / panzoom）为 200
- [ ] ⑤ **本机直连不是 401**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/md-render/api/config'` 返回 200（不是 401；401 = 本批匿名路由未生效）

## 功能级验证项（逐条勾选）

- [ ] **代码块渲染**：语言胶囊（如 `ts` / `json` / `bash`）与高亮正确；行号切换、换行切换、复制按钮可用；超长单行横向滚动不软换行
- [ ] **mermaid 图表卡片**：图表正常渲染；「预览 / 代码」切换、缩放分段、全屏浮窗（Esc / 关闭按钮 / 点遮罩三路退出）可用；导出 PNG / SVG 在「更多」菜单里且能产出文件；故意写一条语法错误的 mermaid → 首屏显示源码 + 一行错误原因 + 重试，不静默丢内容
- [ ] **开关热生效**：关掉「围栏块渲染总开关」保存 → 下一次渲染时围栏块回到宿主原生形态（开关值即时生效、不重启）；再打开恢复增强；关「图表渲染」→ mermaid 块显示为代码块；保存后有「已保存」提示
- [ ] **配置落盘**：改 1–2 个开关保存 → profile 的 `cordis.patch.yml` 中 `md-render` 行 `config` 对应键更新、其他行与其他手写键原样保留；刷新页面回读一致；老 profile 里的旧扁平键仍被读兼容
- [ ] **markdown / 上下文块**：普通 markdown（标题 / 表格 / 任务框 / 引用 / 行内代码 / 图片点击放大）渲染正常；子 agent 回传或 AGENTS.md 的上下文注入块按 markdown 渲染，原文节点保留并隐藏

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
