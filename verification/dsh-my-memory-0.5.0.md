# 发版前人工自测清单 — dsh-my-memory@0.5.0

- 验证环境：__待填（用户本人运行中的 DSH 实例：Web GUI 地址 / 宿主版本）__；待验插件处于启用态
- 版本区间：0.4.0 → 0.5.0（**minor，破坏性**：删除「项目记忆」整套——面板 tab、工具 scope/cwd 参数与输出字段、API 字段、`/my-memory/api/session` 端点、项目存储层与旧位置迁移）
- 确认依据：__待用户本人确认__（浏览器走查由用户本人完成；agent 只做只读取证与单测）
- 存量数据处置：本机 `$DSH_HOME/memory/projects/` 下 5 个项目文件 / 11 条已整理进 Agent 记忆的对应项目文件（`projects/<id>/decisions.md`、`pitfalls.md`）；旧文件不再被读取

## 功能级验证项（逐条勾选）

- [ ] **面板只剩三个 tab**：设置 → 插件 → 记忆，tab 栏依次是「全局记忆 / 全局提示词 / Agent 记忆」，**没有**「项目记忆」；tab 上没有项目计数
- [ ] **全局记忆分区**：说明行是「全局记忆每轮全量注入系统提示词（agent 始终携带，不评分不截断）…」，**没有**项目说明行；列表为空时不再提示「当前无项目会话」
- [ ] **写操作回归**：新增 / 编辑 / 删除各走一次，确认弹层的范围徽标恒显示「全局」（没有「全局 / 项目」二选一），保存 / 删除结果正常
- [ ] **面板不发会话请求**：打开面板后 DevTools Network 里只有 `/my-memory/api/config` 与 `/my-memory/api/memory?scope=global`，**没有** `/my-memory/api/session`
- [ ] **工具参数收敛**：真实会话里 `memory_query` 只有可选 `keyword`、`memory_save` 只有 `desc`/`category`、`memory_delete` 只有 `id`；调用 `memory_query` 返回的结果里没有 `scope` / `cwd` / `projectRoot` 字段
- [ ] **旧数据兼容**：升级后原有全局记忆**一条不丢**，内容与更新时间不变（`$DSH_HOME/memory.json` 未被改写）
- [ ] **项目数据已并轨**：打开本仓会话，系统提示词里 `## 跨会话记忆` 的「本项目」分组能查到原先那几条项目约定（issue/PR 处置、上架 dshmarket 等）
- [ ] **插件测试**：`npm test` 全绿（`npx vitest run` 用例数与 `cucumber-js test/features` scenarios 数以实测输出为准）

## 未验证项与环境限制

- **隔离实例（独立 DSH_HOME）未起**：本次沿用用户当前运行实例；「重启实例后回读一致」「刷新浏览器后 client bundle 重载」按用户日常使用确认。
- **旧 `projects/*.json` 未删除**：本次只停止读取，文件仍留在磁盘（可恢复）；确认新面板与注入无误后由用户自行清理。
- 本插件不发起出站请求，无真实网关验证项。
