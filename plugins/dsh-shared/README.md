# dsh-shared

**DSH 插件共享工具包**：多插件共用的 server 端工具，消除复制粘贴；资源护栏（上限 / 节流 / 淘汰 / 写入调度 / 降级看门狗）统一收口在这里。

## 功能

- **信任源解析** `trustedHostsOf` / `bindHostOf` / `createTrustFence`：从 `webStartup.trustedHosts`（DSH 0.2.1+，`--trusted-host`）+ `webServer.host`（监听地址字面量）取信任源，旧宿主（≤0.2.0）自动回退 `webRuntime.trustedHosts`。**插件不要自己读 `webRuntime`**——0.2.1 已移除该服务，硬注入会让整条插件永久 pending。可选服务一律经 `ctx.get(name, false)` 机会性读取并容错（Cordis 代理对未 inject 的属性访问会抛错），`createTrustFence` 每次请求现读，服务晚就绪也不受影响。
- **根上下文** `rootContext(ctx)` / `CORDIS_ROOT`：cordis 4.2（DSH 0.3.0-rc.1 起）把 `ctx.root` 从普通属性改成符号键 `Symbol.for('cordis.root')`，直接读旧属性会抛 `cannot get property "root" without inject`（Context 是 Proxy），`ctx.root ?? ctx` 兜不住；本函数先按符号读、再回退旧属性、最后返回自身。插件统一用它取常驻 root（监听 / 路由注册）。
- **信任围栏** `isTrustedApiRequest` / `header`：Host-header 信任校验（loopback / 受信权威 / 监听地址、非 cross-site、origin 与 host 同源）。
- **HTTP JSON** `readJsonBody` / `writeJson` / `writeError`：有界 JSON 请求体读取（超过 1,000,000 字符即抛错，空体返回 `{}`）与带 `cache-control: no-cache` 的 JSON 响应写入。
- **配置持久化** `currentProfile` / `profileDirOf` / `patchFileOf` / `extractConfig` / `writePatchConfig`：`cordis.patch.yml` 的 YAML 子集读写（原子写 tmp+rename）。
- **项目根解析** `findProjectRoot(cwd)`：最近 `.git` 祖先目录。
- **异步与消息** `withTimeout(promise, ms)` / `userMessage(text)`。
- **原子写快照** `atomicWriteJson`：JSON 快照原子写；**默认安全**——节流 1s、上限 1MB，被拦不静默（warn + `atomicWriteStats()` 计数），放宽需显式传参。
- **jsonl 增量追加** `jsonlAppender`：只写新行 + 防抖批量追加（默认 `flushMs` 500、`compactLines` 5000），杜绝写放大；`drained()` 是与 `createWriteScheduler.drain()` 同款的确定性就绪信号（清定时器 → 冲刷队列 → 等写链跑完），测试别再 `sleep(flushMs + 余量)` 赌窗口；**高频事件持久化必须用它**。
- **有界容器** `boundedMap`（LRU 默认 / FIFO 可选，默认上限 1000）/ `boundList`（FIFO，默认上限 1000）：上限 + 淘汰语义 + `evicted` 计数 + 淘汰回调，不改变既有持久化格式。
- **写入调度** `createWriteScheduler`：防抖（默认 500ms）+ 最小间隔（默认 1000ms）+ 串行链；`drain()` 是确定性就绪信号（测试替掉 sleep），`flush()` 退出前强写；写回调返回 false（被护栏拒绝）时自动重排，默认最多重试 3 次后告警。
- **资源看门狗** `createResourceGuard`：采样 → 阈值判定 → 连续确认（默认 3 个样本）后降级/恢复；只有磁盘两条（写入速率 50MB/h、单文件 50MB）会触发降级，CPU（10%）/内存（500MB）超限**只告警不降级**。
- **测试工具包**（`dsh-shared/test-kit/*`）：`wait.mjs` 提供 `waitFor` / `waitForFile` / `yieldLoop` / `sleepFor(理由, ms)` 这组就绪等待原语，`react-stub.mjs` 提供 `createReactStub` / `createUiPrimitivesStub` 供 client 半的渲染测试使用；两者都是包内子路径导出（`dsh-shared/test-kit/wait.mjs`）。

## 关键边界：写入节奏只能有一个来源

用 `createWriteScheduler` 时，写回调里的快照原语**必须**带 `minIntervalMs: 0`（关节流，节奏全交给调度器）；反之用 `atomicWriteJson` 节流时不要再套调度器。两道节流同开会让这次写被拒并重排耗尽，结果是**状态永不落盘且不报错**（只剩一条 warn）。

## 安装

> 🎨 **显示面**：本包是库（`dsh.kind=library`），不进插件列表，但仍带 `icon.svg` 与 `locale/{zh,en}.json`，与其它插件保持同一套资产约定（`check:pack-hygiene` 对 library 豁免图标检查，本包主动补齐）。

`dsh-shared` 是纯工具库（`dsh.kind=library`，非 DSH 插件，无 `cordis.patch.yml`），**无需单独安装**——依赖方在 `dependencies` 声明 `dsh-shared` 后由 npm 随插件自动安装。

## 相关文档

→ [共享工具包概述](../../docs/共享工具包/概述.md) · [踩坑索引](../../docs/踩坑/README.md) · 资源预算五维口径见 `skills/resource-budget-review/SKILL.md`
