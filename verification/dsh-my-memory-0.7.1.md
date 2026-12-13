# 发版前人工自测清单 — dsh-my-memory@0.7.1

- 本次发版内容（0.7.0 → 0.7.1，DSH 0.3.0-rc.1 适配）：
  1. 设置页 `settings.plugins.tab` → `settings.section`（id `my-memory` / order 92 / 标题「记忆」）——设置面板一级导航出现，插件管理器对应 bundle 页也能进入
  2. `/my-memory/api` 显式 `auth: 'anonymous'`（宿主 0.3.0 缺省 `required`），本机 / 浏览器直连不被挡住；写操作仍由 `confirmed: true` 用户同意门 + loopback 围栏把关
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（profile bundles 或 `cordis.patch.yml` 有 `my-memory` 行；带 `disabled: true` 时不运行，设置分区与提示词注入都不出现）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**；确认新会话的系统提示词注入效果需要**真实模型会话**
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-my-memory --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **设置导航（核心回归点）**：设置面板一级导航出现「记忆」分区；三个 tab（全局记忆 / 全局提示词 / Agent 记忆）都能切换且内容完整（列表、计数徽标、按钮），不是空白区；重开设置面板后仍在
- [ ] ② **插件管理器 bundle 页**：设置 → 插件 → 「记忆 (dsh-my-memory)」详情页能进入同一设置（内容与 ① 一致、可操作），不串台
- [ ] ③ **插件原有功能**：记忆可新增 / 编辑 / 删除（带确认弹层）；全局提示词可管理；新会话系统提示词里注入生效
- [ ] ④ **浏览器 Console 无未捕获异常**：切三个 tab、开关一次提示词、打开一次新增弹层，DevTools Console 无插件相关未捕获报错
- [ ] ⑤ **本机直连不是 401**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/my-memory/api/config'` 返回 200（不是 401）；写接口缺 `confirmed` 应返回 400 而不是 401

## 功能级验证项（逐条勾选）

- [ ] **记忆增删改确认门**：新增一条记忆 → 居中确认弹层 → 保存后条目出现、计数徽标 +1；删除走红色二次确认，取消后条目不删；重启实例后条目仍在（`$DSH_HOME/memory.json`）
- [ ] **写操作门禁**：`curl -s -o /dev/null -w '%{http_code}' -X POST 'http://127.0.0.1:<port>/my-memory/api/memory' -H 'content-type: application/json' -d '{"action":"add","desc":"骨架自测"}'` 返回 **400**（缺 `confirmed: true` 被拒），说明写入口没有被匿名化顺带放开
- [ ] **全局提示词**：新增一条提示词并启用、上移下移顺序正确；保存后**下一轮**系统提示词里就有该指令（无需重启）；停用后消失；`$DSH_HOME/memory/prompts.json` 落盘正确；内置「中文思考」删除后不复活
- [ ] **注入效果**：新会话的 `system/message` 中「## 全局提示词」出现在系统提示词最前（偏移 0 附近），记忆段排在宿主固定段之后；agent 记忆只含「全局层 + 本项目」条目，其他项目一条都不进上下文
- [ ] **Agent 记忆 tab**：文件视图 / 元数据 / 作用域徽标可见；归档条目仍能看到正文并可一键恢复

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
