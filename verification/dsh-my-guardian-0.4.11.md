# 发版前人工自测清单 — dsh-my-guardian@0.4.11

- 验证环境：__待填（用户本人运行中的 DSH 实例：Web GUI 地址 / 宿主版本）__；待验插件处于启用态
- 版本区间：0.4.10 → 0.4.11（chore：宿主事件契约 fixture 跟随已装宿主 0.2.2-rc.3 重取证；**发布产物与 0.4.10 等价**）
- 确认依据：__待用户本人确认__

## 功能级验证项（逐条勾选）

- [ ] **插件正常加载**：守护/诊断页签可打开，无注册冲突、无未捕获异常
- [ ] **宿主事件契约**：`npm test` 里 `host-event-contract` 绿（新 fixture：installed 0.2.2-rc.3 / 53 个事件；插件监听的 `loader/entry-init`、`loader/partial-dispose` 在两宿主都在）
      - agent 侧佐证：重取证后 `npm test` 13 scenarios / 76 steps 全绿；被删的 `locale/change`、`slots/changed`、`theme/change` 全仓无 `ctx.on` 依赖
- [ ] **降级通道**：配置热更新失败仍由结构化 warn 承接（marker `config reload at %C failed` 在 0.2.2-rc.3 的 `@deepseek-ai/dsh-hmr` 命中 1 处）

## 未验证项与环境限制

- 本次无源码与产物变化，浏览器侧行为与 0.4.10 等价；未另起隔离实例做整树卸载/热挂载复测。
