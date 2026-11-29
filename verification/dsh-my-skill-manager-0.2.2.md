# 发版前人工自测清单 — dsh-my-skill-manager@0.2.2

- 验证环境：__待填（用户本人运行中的 DSH 实例：Web GUI 地址 / 宿主版本）__；待验插件处于启用态
- 版本区间：0.2.1 → 0.2.2（**patch**：详情预览放行指向根外的软链条目；skills 根目录说明性 .md 不再进扫描诊断）
- 确认依据：__待用户本人确认__
- 生效前提：已 `npm run build` 重建 `lib/`，并**重启 DSH 实例**（服务端代码变更不会热更新）

## 功能级验证项（逐条勾选）

- [ ] **软链 skill 详情可读**：设置 → 插件 → Skill 管理 → 点开 `open-design`（或任一 `~/.agents/skills/<name> -> ~/Documents/skills/<name>` 的全局 skill），右列「SKILL.md 前 15 行」显示真实内容，**没有**红色 `resolves outside the allowed roots`
- [ ] **复制全文可用**：同一详情区点「复制全文」，粘出的是完整 SKILL.md
- [ ] **诊断台无说明文件噪音**：诊断区里不再出现 `skills/README.md` 这类「缺 frontmatter」条目（本仓项目作用域下验证）
- [ ] **既有行为不回归**：软链与真目录两类 skill 都能点开；被禁用的 skill 仍显示禁用态、不注入会话
- [ ] **重启后回读一致**：重启实例后全局 / 本项目禁用名单保持原样，列表扫描时间刷新
- [ ] **插件测试**：`npm test` 全绿（9 个测试文件 / 69 用例；cucumber 6 scenarios / 61 steps）

## 未验证项与环境限制

- 未另起隔离 DSH_HOME：本次沿用用户当前运行实例；「重启实例后回读一致」「刷新浏览器后 client bundle 重载」按用户日常使用确认。
- 本插件不发起出站请求，无真实网关验证项。
