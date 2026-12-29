# 历史问题待观察清单（regression watchlist）

> 规则：**已经出现的问题纳入待观察，下次禁止再出现**。本清单按插件分节；每次 e2e 盲测开场取出目标插件分节 + 通用环境/发版分节，把每条转成本次盲测的回归问题（问题 + 期望判据，见 `e2e-cases.md`），强制跑。修复任何新 bug 时在同一次提交里追加一条；通过后更新「最近验证」，条目**永不删除**。

## 条目格式

`| ID | 来源 | 历史症状 | 下次禁止出现（期望结果，可观察） | 强制频率 | 最近验证 |`

## 通用环境与发版

| ID | 来源 | 历史症状 | 下次禁止出现（期望结果，可观察） | 强制频率 | 最近验证 |
|---|---|---|---|---|---|
| W-561 | issue #561 / PR #562 | CI audit 因 semver ReDoS 公告（GHSA-rfgr-cjwv-66j6）在 main 基线失败（semver 7.8.5 / 6.3.1） | `npm audit --package-lock-only --audit-level=moderate --registry=https://registry.npmjs.org` 0 漏洞；overrides 保持 semver 7.8.6 / 6.3.2；CI audit check 绿 | 每次发版必查 | #562 合并后 CI audit 绿 |
| W-485 | issue #485 | 单独安装插件后挂载失败：`Cannot find module 'dsh-shared'`（仓库内包误写在 peerDependencies） | 极简 profile 只装该插件启动/挂载成功（日志无 did not activate / 模块缺失）；`check:standalone-install` 通过 | 每次新装/发版必查 | 待复测 |
| W-ENV-01 | docs/踩坑（两处禁用来源） | 隔离实例里插件被 disabled：页签不出现、API 404、client bundle 不进 manifest | 启动前查两处 disabled；日志无 did not activate / waiting for service | 每次盲测开场必查 | 隔离流程已固化 |
| W-ENV-02 | docs/踩坑（工作区预置） | 无工作区时合成器禁用，点「选择工作区」弹 macOS 原生对话框卡死 agent | workspace.json v3 预置、realpath 路径、GUI 可选工作区并发送消息 | 每次盲测开场必查 | 隔离流程已固化 |
| W-ENV-03 | docs/踩坑（realpath 旧版） | link 的 realpath 指向主工作区旧版 → 假通过/假失败 | 盲测前同步 origin/main 并 realpath 确认指向含修复的代码 | 每次盲测开场必查 | 0.4.16 已确认 |

## dsh-task-reliability

| ID | 来源 | 历史症状 | 下次禁止出现（期望结果，可观察） | 强制频率 | 最近验证 |
|---|---|---|---|---|---|
| W-553 | issue #553（0.4.16 修复） | 完整回复末行 `**……。**` 加粗收尾被误判截断，每回合假发【回合输出未完成】 | 加粗/斜体/删除线/行内码收尾的完整句不出现【回合输出未完成】；无标点长句末行仍触发救场且文案含「末行疑似未收句」不含「达到输出长度上限」（真实对话，DOM `<strong>` 存在） | 每次 dsh-task-reliability 相关盲测必跑 | 0.4.16 隔离盲测通过 |
| W-153 | issue #153 | 循环检测误报：轮询只读重复读取被误判死循环；pendingBreak 跨回合残留导致无工具调用回合也注入【检测到工具调用循环】 | 无工具调用回合不出现工具循环注入；只读轮询不误判；真死循环仍打断（真实会话 + loop-detection 单测） | 每次 dsh-task-reliability 相关盲测必跑 | 待复测（0.4.16 未专项覆盖） |

## dsh-my-guardian

| ID | 来源 | 历史症状 | 下次禁止出现（期望结果，可观察） | 强制频率 | 最近验证 |
|---|---|---|---|---|---|
| W-544 | issue #544（0.4.14 修复） | dsh-my-guardian@v0.4.13 release 失败：teardown-dispose-persist 的 waitForWritesAbove 2000 轮在 CI 并发下假红 | 发版前全量测试通过；CI 并发下不超时假红；测试里 `maxRounds = 20000` 保持 | 每次 dsh-my-guardian 相关盲测/发版必查 | 0.4.14 修复，0.4.15 正式 |
| W-488 / W-503 | issue #488 / #503 | 依赖预检在 app.asar 宿主 / npm 全局 dsh 形态下误报「缺少依赖」，installHint 诱导双实例 | 桌面 app / 全局 dsh 形态启动无依赖预检误报；不出现双实例提示；对应回归单测通过 | 每次 dsh-my-guardian 相关盲测必跑 | 待复测 |

## dsh-my-notify

| ID | 来源 | 历史症状 | 下次禁止出现（期望结果，可观察） | 强制频率 | 最近验证 |
|---|---|---|---|---|---|
| W-NOTIFY-01 | docs/踩坑（飞书卡片 19600 字节） | 飞书卡片按 20000 字节发送被拒；实际按 19600 字节截断 | 飞书卡片请求体 ≤19600 字节；预览与实发同源（POST /notify/api/preview）；模板变量命名空间写法不回归 | 每次 dsh-my-notify 相关盲测必跑 | 待复测 |

## 维护流程

1. 盲测发现新问题（FAIL）→ 修复后在同一提交：本表对应插件分节追加条目 + 在 `e2e-cases.md` 的维度/示例里补生成指引；
2. 下次盲测开场读本表：取目标插件分节 + 通用环境/发版分节，逐条转成本次回归问题并入批次（不得跳过）；
3. 结果写入 verification 清单的「历史回归（待观察项）」段：`W-ID + PASS/FAIL + 证据`；
4. 条目通过后更新「最近验证」，条目永久保留；其它插件历史问题追加到各自新分节。
