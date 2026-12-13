# 发版前代验记录 — DSH 0.3.0-rc.1 适配批次（2026-12-13）

> 授权：用户在会话中明确要求「你自己简单验证一下吧」。本记录替代 3c 的「用户本人手工自测」，
> 由 agent 在**隔离实例**完成设置分区与 API 的可达性验证；深度功能走查与真实登录态仍未覆盖（见末节）。

## 环境

| 项 | 值 |
| --- | --- |
| 宿主 | DSH 0.3.0-rc.1（桌面 app 内 app.asar 的 @deepseek-ai 包） |
| DSH_HOME | `/tmp/dsh-self-verify`（隔离，未复制任何用户私密配置/密钥） |
| profile | `verify`，由 shipped `web` 模板派生 + 11 个插件 `link:` 安装 |
| 端口 | 127.0.0.1:47901 |

## 结果

1. **激活**：冷启动日志只有 1 行 token URL，无 `did not activate` / `warning` / `pending` → 11/11 插件激活（修复前为 7 激活 / 4 未激活 + guardian 静默降级）。
2. **HTTP API（无 cookie curl，验证 auth:'anonymous' 与 fence）**：
   `/notify/api/info` 200 · `/task-reliability/api/info` 200 · `/file-activity/api/stats` 200 ·
   `/my-skill-manager/api/list` 200 · `/md-render/api/config` 200 · `/observability/api/status` 200 ·
   `/remote/api/info` 200（修复前 401）· `/context/api/stats` 与 `/guardian/api/status` 返回插件自有
   `unknown ... API method` 404（= 路由已挂载、fence 放行、仅方法名不匹配）——**无 401**。
3. **设置面板**：8 个插件的 `settings.section` 分区全部出现在设置导航：
   文件活动 · Skill 管理 · 渲染 · 通知 · 记忆 · 可观测性 · 任务可靠性 · 远程控制。
   抽查「渲染 / 记忆 / 远程控制 / 通知」内容完整（Markdown 4 项与开关、三 tab 记忆、Token/超时/Webhook、5 事件与模板预览）。
   修复前只有 3 个分区可见（其余 5 个因一次性 `ctx.get('slots')` 早退而静默消失）。
4. **Console**：首屏 errors = 0；打开设置面板后出现 3 条宿主内置包的噪声（`renderSlot('root') before registration`、
   `ModelsSettingsStore: cannot get required service "remote" in inactive context`、`AgentPresetSeatController: ... "sessions" ...`）——
   均为未登录隔离实例下宿主自带插件的行为，stack 全部指向 `@deepseek-ai/dsh-client-ui-*`，与本仓插件无关。
5. **截图**：`tmp/upgrade-0.3.0-rc.1/evidence/self-verify-settings-all.png`（全部 8 个分区的设置导航）/ `self-verify-settings-notify.png`（通知分区内容）。

## 未验证（如实）

- 真实登录 profile、真实模型调用、插件深度功能（文件预览、mermaid 渲染、通知实发、远程指令执行等）未走查；
- 桌面宿主（`@deepseek-ai/dsh-desktop-host`）差异未覆盖，本次隔离实例用 shipped web 模板；
- 设置页在新画布下的视觉观感（间距/滚动）只做了内容完整性检查，未做截图级视觉评审。

## 清理

隔离实例已 kill、`/tmp/dsh-self-verify` 已删除、agent-browser 会话已关闭。
