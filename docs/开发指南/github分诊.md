---
title: GitHub 问题分诊、派发与需求登记
description: 检查/处理当前项目 GitHub 仓库健康（issue / 安全告警 / CI 失败 / PR / workflow），把模糊想法登记成规范 issue
---

# GitHub 问题分诊、派发与需求登记

> **通用 leader 规则（派发 / 并行 / 验收 / 汇报）唯一权威 = 全局 `leader-ops` skill**——本文只写本仓库专属落地。
> **GitHub 操作一律用 `github-ops` 的 `ghops` 命令**（查询、建/评论 issue、建/合并 PR、发 release）；本地 git 操作用原生 `git`，推送用 `ghops push`。不调用 API、不读取 token/凭据。
> **网络前置（必跑）**：本机到 GitHub 的唯一可靠通路是「代理 + HTTP/1.1」——并发派发子代理前先跑 `gh-net check` 自检；配置与排障见 [fork池与网络](fork池与网络.md)。

## 何时使用

- 检查/处理仓库健康：open issue、依赖/代码扫描/密钥告警、Actions 失败、冲突或 CI 红的 PR、workflow 维护
- 用户提出新功能/体验改进诉求，要登记成规范 issue（见「需求登记」）
- **不使用**：开发/修改功能本身（用 [development-lifecycle](../../skills/development-lifecycle/SKILL.md)）；给官方仓库提建议（先确认对方惯例）

## 第一步：收集问题

按 `github-ops` 用 `ghops` 查询并返回精简清单（编号/标题/链接/摘要）：

- `ghops issue list baosfeng/my-dsh-plugins --state open` — open issues
- `ghops alerts baosfeng/my-dsh-plugins --state open` — 安全告警（依赖/代码扫描/密钥泄露）；**看到「0 条」时必须读紧跟其后的 ⚠ 提示行**：可能还有已关闭/auto_dismissed 的告警，用 `--state closed` 复查——把「没有」当成「不存在」是安全假阴性的入口（见 [踩坑](../踩坑/README.md)）
- `ghops actions list baosfeng/my-dsh-plugins --limit 20` — 最近运行，筛出失败的；按分支看用 `--branch <分支>`
- **判断某个 PR 的 CI 是否绿，只用 `ghops pr checks baosfeng/my-dsh-plugins <PR 编号>`**——一条命令给出每个 check 的名称/状态/结论 + 失败 job 名 + head 分支/SHA + 合并判定。**绝不要用 `ghops actions list --ref <分支>`**：`--ref` 只对 `run` 有效，`list` 会静默忽略并返回全局最新 run → 把全绿 PR 判成红。取任何 run 日志前先亮明归属/加 `--expect-branch <分支> [--expect-sha <sha>]`。首次贡献者 fork PR 停在 `action_required` 时用 `ghops actions approve baosfeng/my-dsh-plugins <run-id>` 批准
- `ghops pr list baosfeng/my-dsh-plugins --state open` — open PR 健康检查（冲突/CI 红/无 review/超时未合并）
- `ghops actions workflows baosfeng/my-dsh-plugins` — workflow 清单（定时任务缺失、废弃语法、失败率高的纳入维护）
- **必做（不能只看 open）：`bash scripts/check-dependabot-closed.sh baosfeng/my-dsh-plugins .`** — 复查已关闭的 Dependabot 告警（退出码 1 = 需人工判读；判读规则见 [fork池与网络](fork池与网络.md)）

具体参数见 `ghops <命令> --help`；命令不存在时用 `python3 <github-ops 技能目录>/scripts/ghops.py` 代替。

**排序：** 合并所有待处理问题后**按编号从小到大排序**，作为派发顺序；主 agent 严格按此顺序推进，不得乱序、不得跳过。

## 第二步：派发子 agent（编号从小到大）

按排序后的问题清单逐个派 `subagent`。prompt 的通用七项见全局 `leader-ops` §四；本仓库必须额外钉死：

```
- 仓库：baosfeng/my-dsh-plugins；问题类型 + 编号 + 链接；标题与正文 / 告警摘要
- 任务：定位根因（可读本地代码）→ 修复；能改就改，不能改给出根因与建议
- 约束：不 push 主分支；只在分配给你的 fork 工作（/tmp/gh-fork-<编号>，目录已就位，不要 cd 到其他目录）；在该 fork 内建独立分支 fix/<编号>；一任务只一个分支一个 PR，PR 标题带问题编号；任何 GitHub 操作使用 ghops，不得调用 API / 读取凭据
- 验收：按「按问题类型判定已完成」表逐项达标
- 停止条件：到预算上限先交阶段性成果并回报卡点；同一命令 / skill 连续失败 3 次即停并上报；轮询 CI 用 ghops actions watch 后台等
- 输出：根因一句话 + 修复方案 / 变更文件 + PR 链接（如适用）；只回传结论与证据，不回传全量 diff / 全量日志
```

### fork 池（本仓库隔离方案，必须遵守）

每个修复类子任务拥有且仅拥有一个 fork（`/tmp/gh-fork-<编号>`）；主路径 `node scripts/fork-pool.mjs create <编号>` → `check` → `clean <编号> --yes`。完整规则与手工 5 步兜底见 [fork池与网络](fork池与网络.md)；write scope 粒度、基线冻结、收尾核验见 [leader 行为规范](leader行为规范.md) 第八 / 九节。

### 主 agent 职责

1. **进度**：维护「编号 → 状态」清单（待处理 / 处理中 / 已验收 / 未达标），按编号升序推进；派发前确认上一个子任务已验收、fork 已就位。
2. **验收**：按「按问题类型判定已完成」表判过/不过；判读与取证归属见全局 `leader-ops` §五。
3. **成本观测**：每完成一个子 agent 跑一次 `node scripts/agent-cost.mjs`（退出码 1 = 有超限会话）。
4. 验收通过后：记录状态、清理该 fork（`node scripts/fork-pool.mjs clean <编号> --yes`）、按序进入下一个问题。

### 子任务独立提交

- 每个子 agent 验收达标后立即单独提交：fork 内修改 + `git commit` → `ghops push --dir <fork> --branch` → `ghops pr create --base main`；一个子任务 = 一个分支 = 一个 PR，不合流到其他人提交。
- 无法修复的子任务：把根因与建议评论到对应 issue/PR，不建空 PR。
- 合并 / 关闭 / 发布的归属与留痕要求见全局 `leader-ops` §五与 `AGENTS.md`。**不主动关闭 issue**（用户全权委托时按已回复结论自主关闭）。

### 按问题类型判定「已完成」

| 问题类型 | 达标条件 |
| --- | --- |
| issue（BUG） | 根因确认 + 修复代码 + `cd plugins/<name> && npm test` 通过 + 已建 PR；一个 PR 只覆盖这一个 issue |
| 安全告警 | 依赖/代码已修复，升级前查上游 CHANGELOG/breaking changes；测试通过；已建 PR；无修复版本时给出原因与建议并评论。Dependabot 类必须附已关闭告警复查证据：`check-dependabot-closed.sh` 输出 + 退出码由 1 变 0 |
| Actions 失败 | 先 `ghops pr checks` 确认红在哪个 job（不要用 `actions list --ref`）→ 取 run 日志 → 定位失败步骤与根因 → 修复 + 已建 PR；重跑通过才算完成 |
| PR 健康检查 | 确认问题（冲突 / CI 红 / 无 review / 超时）→ `ghops pr checks` 判定 CI 是否真红 → rebase 最新 main 解冲突或修 CI → 重跑绿 → 更新 PR 描述/评论；无法处理则给建议评论 |
| CICD workflow 维护 | 修改目标明确 → 本地 YAML 语法校验 → 改动 + 已建 PR → 相关 action 重跑通过 |
| 分析类（不改代码） | 给出明确结论（无需修复 / 等上游 / 建议方案）并发布到对应 issue / PR |

## 第三步：汇总

收集所有子 agent 结果，给用户一张汇总表（含验收结论），并**必须给出一张处置表**逐条反馈（合并与不合并都必须反馈：哪个 issue/PR 合并了、哪个没合并、为什么、什么条件下再推进），在对应 PR/issue 公开留痕（`ghops pr comment` / `ghops issue comment`）——不得静默合并、不得静默丢弃（规范见 [工程效率规范](工程效率规范.md) 第十二节）。验收未通过/卡住的子任务单列并说明原因与下一步。

## 需求登记（把模糊想法变成规范 issue）

**何时用**：用户提出新功能/体验改进诉求，要登记为可追溯、可指派、可验收的需求 issue。**不使用**：动手开发功能本身（走 [development-lifecycle](../../skills/development-lifecycle/SKILL.md)）；给官方仓库提建议（先确认对方惯例）。

1. **澄清（默认不追问）**：用户已授权直接执行，表述缺信息时优先靠现状调研 + 上下文合理推断补齐；只有需求方向确实无法推断时问一次。补齐要点：期望形态、范围、优先级（未说明就不写）。
2. **防重复（必做）**：`ghops search issues "repo:baosfeng/my-dsh-plugins <关键词>"`（多组关键词：原词 + 同义词 + 英文）。命中 open 且需求相同 → 不重复开，贴链接建议跟帖；closed 且已实现 → 告知用户；closed 但未实现 → 开新 issue 并注明关联旧 issue；未命中 → 正常开。
3. **现状调研**：`plugins/<name>/` 先 `ls` 确认结构再读：server 端 `lib/index.js`；client 端 `lib/client.js` 可能是构建产物（源码在 `client.src.js` 或 `lib/parts/*.part.js`），不要改/引用构建产物当源码。把现状事实写进 issue 背景。
4. **方案设计（UI/交互类必做）**：找可参考方案或自设计一套并给出颜色/图标对应表；给 ≥2 个方案 + 推荐理由（风格统一性、体积、依赖取舍）。
5. **起草**：标题统一 `[需求]` 前缀，格式 `动词 + 对象 + 期望效果`，不用「优化一下」这类空泛词；正文结构：

```markdown
# [需求] <动词 + 对象 + 期望效果>

## 背景        <!-- 当前体验 / 痛点 / 为什么需要 -->
## 期望行为    <!-- 改完后用户应该看到/体验到什么 -->
## 建议方案    <!-- 首选方案；UI 类附图标/配色方案与对比依据 -->
## 备选方案    <!-- 首选不可行时的做法 -->
## 验收标准
- [ ] <可勾选的验收项 1>
## 附件        <!-- 截图 / 设计稿 / 参考链接 -->
```

6. **提交**：`ghops issue create baosfeng/my-dsh-plugins --title "..." --body "..."`；成功→把链接贴给用户。提交前自查：标题规范、模板字段齐全、验收标准可勾选、防重复已做、现状已核实、UI 类满足第 4 步。需求对象不明 / 与现状冲突 / 含破坏性语义时先问一次。
7. **联动**：用户要开发该需求 → 交给 [development-lifecycle](../../skills/development-lifecycle/SKILL.md)；`[需求]` issue 不派修复类子 agent。

## 参考

| 文件 | 内容 |
| --- | --- |
| [fork池与网络](fork池与网络.md) | 网络前置实测与三层配置、已关闭 Dependabot 告警复查、fork 池隔离与手工兜底 |
| [leader 行为规范](leader行为规范.md) | 本仓 leader 落地（fork 池、write scope、验收纪律） |
| [工程效率规范](工程效率规范.md) | issue/PR 处置留痕、成本观测口径 |
| 全局 `leader-ops` / `github-ops` skill | 通用派发/验收/汇报唯一权威 · ghops 命令 |

## 常见错误

| 错误 | 解法 |
| --- | --- |
| 一个子 agent 处理所有问题 | 每次只处理一个问题，并行派多个，派发顺序严格按编号从小到大 |
| 多个子 agent 共用同一 git 仓库 | 各用独立 fork `/tmp/gh-fork-<编号>`；共享工作区会互相污染 |
| fork 不清理 / 子 agent 越界操作 | 汇总后 `fork-pool clean`；只允许操作自己被分配的 fork 目录 |
| 把 `[需求]` issue 当 BUG 派子 agent 修 | 需求转 development-lifecycle；本流程只处理 BUG/告警/CI/PR/workflow |
| 自己写 curl/gh/API 访问 GitHub | 一律用 ghops；凭据由 ghops setup 封装 |
| 只看 issue 漏掉告警/CI/PR | 四类查询一次跑全（issue/alerts/actions/pr） |
| 重复处理已交付的工作 | 接手前先盘点：`ghops pr list --state all` + main 历史核对 merged_at（不要用 `git cherry` 判——squash 必然假阴性） |
| `ghops pr create` 报 nil is not a string | 显式加 `--base main` |
| 只看 `ghops alerts --state open` 就断言「没有依赖漏洞」 | 每次收集都必须跑 `check-dependabot-closed.sh` |
| `auto_dismissed` 当成「已修复」 | 必须拿 lockfile 实际版本与 `vulnerable_version_range` 对一遍（脚本已内置） |
| 关闭 PR 让用户去网页操作 | `ghops issue close <repo> <PR 号>`（PR 即 issue） |
| 用双引号传含反引号的评论正文 | 用 heredoc（EOF 加引号）并回读确认正文完整 |
