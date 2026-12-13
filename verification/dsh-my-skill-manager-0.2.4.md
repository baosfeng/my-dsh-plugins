# 发版前人工自测清单 — dsh-my-skill-manager@0.2.4

- 本次发版内容（0.2.3 → 0.2.4，DSH 0.3.0-rc.1 适配）：
  1. 面板注册 `settings.plugins.tab` → `settings.section`（id `my-skill-manager` / order 90 / 标题「Skill 管理」）——设置面板一级导航出现，插件管理器对应 bundle 页也能进入
  2. `/my-skill-manager/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机 / 浏览器直连不被挡住；鉴权仍由插件 loopback 信任围栏承担
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__` / 本项目工作区路径 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有本插件行；带 `disabled: true` 时不运行，设置分区不出现、API 404）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-skill-manager --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「Skill 管理」分区；内容完整——搜索框、来源/状态筛选、四种排序、卡片 / 紧凑表切换、skill 列表都有，不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「Skill 管理 (dsh-my-skill-manager)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：skill 列表可加载、双作用域启停生效、详情与 SKILL.md 预览可用
- [ ] ④ **浏览器 Console 无未捕获异常**：打开设置分区、搜索一次、点开一个 skill 详情、切一次视图，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/my-skill-manager/api/list?cwd=<本项目工作区路径>'` 返回 200（不是 401；401 = 本批匿名路由未生效）

## 功能级验证项（逐条勾选）

- [ ] **双作用域启停**：把某个 skill 设为「全局禁用」→ 徽标显示「全局已禁用」、新会话不再注入；切「本项目禁用」只影响当前项目（换项目/会话后状态不同）；恢复启用后徽标回到「生效」
- [ ] **搜索 / 筛选 / 排序 / 视图**：按名称与描述搜索有结果；来源与状态筛选生效；四种排序（名称 / 使用次数 / 最近使用 / 来源）切换后顺序变化；卡片流与紧凑表共享筛选状态
- [ ] **详情**：点开任一 skill 显示路径（可复制）、provider、调用能力、来源、使用统计；SKILL.md 只读预览前 15 行且可展开复制全文（软链 skill 也能读到真实内容，不报 `resolves outside the allowed roots`）
- [ ] **重新扫描**：在 skills 目录新建一个合法 skill 后点「重新扫描」→ 立即可见，无需重启；扫描诊断台不出现说明性 `.md`（如 `README.md`）噪音
- [ ] **持久化**：禁用名单写到 `$DSH_HOME/skills.enabled.json`（项目作用域写 `<项目根>/.dsh/skills.enabled.json`），使用统计写 `$DSH_HOME/skills.usage.json`；重启实例后禁用状态与统计保持

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 批量启停 / 破坏性操作的内联二次确认如需验证，请先备份 `skills.enabled.json`
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
