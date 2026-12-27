# 发版前人工自测清单 — dsh-task-reliability@0.4.15

- 本次发版内容（0.4.14 → 0.4.15，DSH 0.4.0-rc.1 适配）：
  1. 模型请求失败自动重试改用 `agent/request-finish`（0.4 已移除 `agent/request-error`）：仅对 `reason.kind` 为 `error` / `aborted` 且 `reason.failure.code` 可重试的尝试返回 `{ kind: 'retry' }`
  2. 正常结束（`stop` / `tool-calls` / `max-tokens` 等）委托 `next()`，不会误重发成功请求
  3. 重试逻辑抽到 `src/retry.ts`（`events.ts` 431→375 行，尺寸/复杂度门禁回绿）
- 验证环境（用户本人填写）：`DSH_HOME=__待填__` / 端口 `__待填__`（Web GUI `http://127.0.0.1:__端口__/?token=…`）/ 浏览器 `__待填__`
- 待验插件处于启用态：是 / 否（本插件当前在 desktop profile 未启用，需在隔离 profile 显式启用；profile bundles 或 `cordis.patch.yml` 内有本插件行且未 disabled）
- 自测前提：装本次目标版本产物并**重启 DSH 实例**
- 确认依据：__待用户本人确认__（完成后 `node scripts/release.mjs dsh-task-reliability --confirm-manual-tested --push`）

## 本次适配重点（本批核心回归点，逐条勾选）

- [ ] ① **自动重试恢复（核心回归点）**：隔离 profile 下触发一次可重试的模型请求失败（如断网/超时类错误），日志出现 `[dsh-task-reliability] 请求失败自动重试（sessionId=…，错误码=TIMEOUT…，第 1/3 次）`，随后该请求被重发并成功
- [ ] ② **正常轮次不重复发送**：一次成功的模型回复只发出一次请求，日志中没有「请求失败自动重试」
- [ ] ③ **不可重试错误**：`INVALID_ARGUMENT` 等不可重试错误不重试，按宿主默认失败路径结束
- [ ] ④ **重试上限 / 中止**：超过 `retryMax` 或回合被中止后不再重试，委托 `next()`
- [ ] ⑤ **插件原有功能**：侧边栏「任务可靠性」页签可打开，任务列表 / 待确认问题 / 模式切换正常；`/task` 命令可用
- [ ] ⑥ **浏览器 Console 无未捕获异常**：打开页签、改一项设置保存、触发一次 `/task` 命令，DevTools Console 无插件相关未捕获报错

## 功能级验证项（逐条勾选）

- [ ] **设置保存与落盘**：把 `retryMax` 改为 5 保存 → profile 的 `cordis.patch.yml` 对应行 `config` 更新、其他手写键保留；重启后回读一致
- [ ] **本机 API 可用**：`curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:<port>/task-reliability/api/info'` 返回 200（非 401/404）
- [ ] **重启恢复**：`$DSH_HOME/task-reliability.json` 是合法 JSON；重启实例后任务与待确认问题恢复

## 未验证项与环境限制

- __待用户本人填写__：未覆盖的场景 / 缺少的凭据或数据 / 主动跳过的项（没跑过的不要写成通过）
- 本清单由 agent 按 `verification/README.md` 模板生成，全部条目保持未勾选；agent 未代跑任何浏览器走查与真实实例验证（仓库约定：真实环境 / 浏览器验证归用户本人）
