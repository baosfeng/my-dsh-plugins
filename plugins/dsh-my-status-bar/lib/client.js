/**
 * dsh-my-status-bar — client half (browser). SOURCE TEMPLATE.
 *
 * Composer-dock status bar pill (official conversation.composer.dock list
 * seat) + settings section (settings.section list seat). Data comes from the
 * plugin's own /my-status-bar/api/{snapshot,config} routes.
 *
 * BUILD NOTE: scripts/build.mjs compiles src/client/parts/*.ts and splices the
 * pieces into the PART placeholders below, then writes lib/client.js — the
 * artifact actually served by DSH and MUST be committed.
 */
window.__ModuleLoader__.load({
  id: 'dsh-my-status-bar',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    const { createElement, useEffect, useRef, useState } = require('react')
    const { createPortal } = require('react-dom')

    "use strict";
const TEXT = {
    title: '状态栏',
    settingsSub: '在会话输入框下方的 composer dock 显示环境与系统读数。改动即时生效并自动保存。',
    badge: '插件',
    itemsHead: '显示项目',
    itemsHint: '用 ↑ ↓ 调整顺序；关闭后不在胶囊与弹层中显示',
    intervalName: '刷新间隔',
    intervalSub: '页面可见时按此间隔刷新，切换标签页时暂停',
    modeName: '显示模式',
    modeSub: '紧凑模式只保留图标与关键数字，适用于窄屏或空间不足',
    keepName: '刷新失败时保留最后数据',
    keepSub: '快照刷新失败期间在胶囊标注「刷新失败 · 重试中」，重试成功后自动刷新',
    modeFull: '完整',
    modeCompact: '紧凑',
    saveSaved: '已保存 · 改动即时生效',
    saving: '保存中…',
    saveFailed: '保存失败 · 未生效',
    loadFailed: '配置读取失败 · 使用默认值',
    reset: '恢复默认',
    gitName: 'Git 分支与变更',
    gitSub: '分支名 + 变更数，如 main · 3 变更',
    cpuName: 'CPU 使用率',
    cpuSub: '整机 CPU 占用，保留整数百分比',
    sessionName: '会话时长',
    sessionSub: '当前会话已持续的时间',
    memoryName: '内存使用',
    memorySub: '已用内存与占比',
    clockName: '时钟',
    clockSub: '本机当前时间',
    connectionName: '连接状态',
    connectionSub: '本地快照刷新状态：在线 / 刷新失败',
    diskName: '磁盘使用',
    diskSub: '工作区所在磁盘的已用占比',
    batteryName: '电池',
    batterySub: '电量与充电状态（无电池设备显示 —）',
    networkName: '网络速率',
    networkSub: '实时上行 / 下行流量',
    gitTitle: 'Git',
    cpuTitle: '系统',
    sessionTitle: '会话',
    memoryTitle: '内存',
    clockTitle: '时间',
    connectionTitle: '连接',
    diskTitle: '磁盘',
    batteryTitle: '电池',
    networkTitle: '网络',
    repo: '仓库',
    branch: '分支',
    changeStats: '变更统计',
    changesAria: '变更文件（前 5 条）',
    cpu: 'CPU',
    cores: '核心数',
    platform: '平台',
    load: '负载',
    used: '已用',
    free: '可用',
    total: '总计',
    cpuModel: 'CPU 型号',
    trend: 'CPU 趋势',
    peak: '峰值',
    upstream: '上游',
    lastCommit: '最近提交',
    moreFilesPrefix: '还有 ',
    moreFilesSuffix: ' 个文件',
    turnsSteps: '轮次与步骤',
    llmTime: '模型用时',
    toolTime: '工具调用用时',
    ttft: '首 token 平均 TTFT',
    outputSpeed: '输出速度',
    uptime: '已开机时长',
    latency: '请求延迟',
    lastError: '上次错误',
    dataSource: '数据来源',
    dataSourceLocal: '本地插件采集',
    duration: '会话时长',
    startedAt: '开始时间',
    sessionId: '会话 ID',
    workspace: '工作区',
    date: '日期',
    timeZone: '时区',
    currentTime: '当前时间',
    state: '状态',
    lastUpdated: '最后更新',
    interval: '刷新间隔',
    online: '在线',
    offlineShort: '刷新失败',
    offlineReconnecting: '刷新失败 · 重试中',
    offlineNoRetain: '刷新失败 · 未保留数据',
    offlineNoteRetainPrefix: '刷新失败，显示的是 ',
    offlineNoteRetainSuffix: ' 的最后数据；重试成功后自动刷新。',
    offlineNoteNoRetain: '刷新失败，未保留最后数据；重试成功后自动刷新。',
    offlineNoteNoData: '等待重试成功后刷新数据。',
    noCwd: '无工作目录',
    notRepo: '非 Git 仓库',
    gitUnavailable: 'Git 不可用',
    detached: 'detached',
    pausedSuffix: '（暂停中）',
    memory: '内存',
    diskUsed: '已用',
    diskFree: '可用',
    diskTotal: '总计',
    diskMount: '挂载点',
    batteryLevel: '电量',
    batteryState: '状态',
    batteryRemaining: '剩余时间',
    batterySource: '电源',
    batteryStateCharging: '充电中',
    batteryStateDischarging: '放电中',
    batteryStateFull: '已充满',
    batteryStateAc: '已接电源 · 未充电',
    netDown: '下行',
    netUp: '上行',
    netRx: '累计接收',
    netTx: '累计发送',
    netIface: '接口',
    detailSuffix: ' 详情',
};

    "use strict";
function iconFrame(...children) {
    return createElement('svg', {
        className: 'ic',
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.4',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
    }, ...children);
}
function gitIcon() {
    return iconFrame(createElement('circle', { cx: 5, cy: 4, r: 1.6 }), createElement('circle', { cx: 5, cy: 12, r: 1.6 }), createElement('circle', { cx: 11, cy: 6.5, r: 1.6 }), createElement('path', { d: 'M5 5.6v4.8M11 8.1c0 2-2 2.3-4.2 2.6' }));
}
function cpuIcon() {
    return iconFrame(createElement('rect', { x: 4, y: 4, width: 8, height: 8, rx: 1.5 }), createElement('path', { d: 'M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2' }));
}
function sessionIcon() {
    return iconFrame(createElement('circle', { cx: 8, cy: 8.8, r: 5.2 }), createElement('path', { d: 'M8 5.8v3l2 1.2M6.2 1.8h3.6' }));
}
function memoryIcon() {
    return iconFrame(createElement('rect', { x: 2, y: 4, width: 12, height: 8, rx: 1.5 }), createElement('path', { d: 'M5 6.5v3M8 6.5v3M11 6.5v3' }));
}
function clockIcon() {
    return iconFrame(createElement('circle', { cx: 8, cy: 8, r: 5.8 }), createElement('path', { d: 'M8 4.6V8l2.2 1.4' }));
}
function connectionIcon() {
    return iconFrame(createElement('path', { d: 'M3 6.5a7 7 0 0 1 10 0M5.2 9.1a4.4 4.4 0 0 1 5.6 0' }), createElement('circle', { cx: 8, cy: 11.8, r: 1 }));
}
function diskIcon() {
    return iconFrame(createElement('rect', { x: 2, y: 3, width: 12, height: 10, rx: 2 }), createElement('path', { d: 'M2 9h12M11 6.5h1' }));
}
function batteryIcon() {
    return iconFrame(createElement('rect', { x: 2, y: 5, width: 11, height: 6, rx: 1.5 }), createElement('path', { d: 'M14 7v2M4 7v2M6 7v2M8 7v2' }));
}
function networkIcon() {
    return iconFrame(createElement('path', { d: 'M8 3v10M8 3L5.5 5.5M8 3l2.5 2.5M8 13l-2.5-2.5M8 13l2.5 2.5' }));
}
function statusIcon(id) {
    if (id === 'git')
        return gitIcon();
    if (id === 'cpu')
        return cpuIcon();
    if (id === 'session')
        return sessionIcon();
    if (id === 'memory')
        return memoryIcon();
    if (id === 'clock')
        return clockIcon();
    if (id === 'connection')
        return connectionIcon();
    if (id === 'disk')
        return diskIcon();
    if (id === 'battery')
        return batteryIcon();
    return networkIcon();
}

    "use strict";
const STYLE_PILL = `
[data-dsh-status-bar],
[data-dsh-status-bar] *,
[data-dsh-status-bar] *::before,
[data-dsh-status-bar] *::after {
  box-sizing: border-box;
}
[data-dsh-status-bar] {
  --dsh-sb-warn-text: color-mix(in srgb, var(--dsw-alias-state-warn-label, #dd8629) 50%, var(--dsw-alias-label-primary, #0f1115));
  --dsh-sb-success-text: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 45%, var(--dsw-alias-label-primary, #0f1115));
  --dsh-sb-error-text: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ec1313) 55%, var(--dsw-alias-label-primary, #0f1115));
  --dsh-sb-warn-bg: color-mix(in srgb, var(--dsw-alias-state-warn-label, #dd8629) 12%, transparent);
  --dsh-sb-badge-bg: color-mix(in srgb, var(--dsw-alias-label-primary, #0f1115) 6%, transparent);
  --dsh-sb-focus-ring: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #4176e6) 70%, transparent);
}
[data-dsh-status-bar="settings"] {
  min-width: 0;
}
[data-dsh-status-bar="pills"] {
  display: contents;
}
[data-dsh-status-bar="pills"][data-mode="icon"] {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 2px 8px;
  min-width: 88px;
  max-width: 60%;
  flex: 0 1 auto;
}
[data-dsh-status-bar="pills"][data-mode="icon"] .anchor {
  flex: 0 0 auto;
}
[data-dsh-status-bar="pills"] .anchor {
  display: inline-flex;
  flex: 0 1 auto;
  min-width: 0;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
}
[data-dsh-status-bar] .pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  padding: 1px 8px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #61666b);
  font: inherit;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  font-weight: 400;
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
[data-dsh-status-bar] .pill .ic {
  width: 14px;
  height: 14px;
  flex: none;
}
[data-dsh-status-bar] button.pill {
  cursor: pointer;
}
[data-dsh-status-bar] button.pill:hover,
[data-dsh-status-bar] button.pill[aria-expanded="true"] {
  background: var(--dsw-alias-interactive-bg-hover, #2631480f);
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] button.pill:focus-visible {
  outline: none;
  box-shadow: var(--dsh-sb-focus-ring);
}
[data-dsh-status-bar] .seg {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
}
[data-dsh-status-bar] .seg-full {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
[data-dsh-status-bar] .seg-compact {
  display: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
[data-dsh-status-bar] .stat-pill.is-offline {
  color: var(--dsh-sb-warn-text);
}
[data-dsh-status-bar] .stat-pill[data-mode="compact"] .seg-full {
  display: none;
}
[data-dsh-status-bar] .stat-pill[data-mode="compact"] .seg-compact {
  display: block;
}
[data-dsh-status-bar] .stat-pill[data-mode="compact"] {
  gap: 6px;
}
[data-dsh-status-bar] .stat-pill[data-mode="icon"] {
  padding: 1px 5px;
  gap: 0;
}
[data-dsh-status-bar] .stat-pill[data-mode="icon"] .seg {
  display: none;
}
[data-dsh-status-bar] .stat-pill.is-offline[data-mode="icon"] {
  background: var(--dsh-sb-warn-bg);
  color: var(--dsh-sb-warn-text);
}
[data-dsh-status-bar] .dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .dot.ok {
  background: var(--dsw-alias-state-success-primary, #22c55e);
}
[data-dsh-status-bar] .dot.warn {
  background: var(--dsw-alias-state-warn-label, #dd8629);
}
[data-dsh-status-bar] .dot.err {
  background: var(--dsw-alias-state-error-primary, #ec1313);
}
[data-dsh-status-bar] .status-inline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
`;

    "use strict";
const STYLE_PANEL = `
[data-dsh-status-bar] .panel {
  position: fixed;
  z-index: 1100;
  box-sizing: border-box;
  width: 380px;
  min-width: min(300px, calc(100vw - 24px));
  max-width: min(440px, calc(100vw - 24px));
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  padding: 16px;
  border: 0;
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-specific-menu, #f8f9faf0);
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1, #0000000a);
  box-shadow: var(--dsw-elevation-prominent, 0 3px 8px #0000000a, 0 0 20px #0000000d);
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary, #61666b);
  cursor: default;
  overflow-x: hidden;
  overflow-y: auto;
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: calc(anchor(top) + 8px);
  left: anchor(left);
  right: 12px;
  position-try-fallbacks: --dsh-sb-window, --dsh-sb-opposite, --dsh-sb-wide-opposite, --dsh-sb-tall, --dsh-sb-viewport;
  align-self: end;
  justify-self: start;
  height: fit-content;
  min-height: 0;
  margin: 0;
}
@position-try --dsh-sb-window {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: calc(anchor(top) + 8px);
  left: 12px;
  right: 12px;
  margin: 0;
  align-self: safe end;
  justify-self: safe end;
}
@position-try --dsh-sb-opposite {
  top: calc(anchor(bottom) + 8px);
  bottom: 12px;
  align-self: start;
}
@position-try --dsh-sb-wide-opposite {
  top: calc(anchor(bottom) + 8px);
  bottom: 12px;
  left: 12px;
  right: 12px;
  align-self: start;
  justify-self: safe end;
}
@position-try --dsh-sb-tall {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: 12px;
  left: anchor(left);
  right: 12px;
  margin: 0;
  align-self: safe start;
  justify-self: start;
}
@position-try --dsh-sb-viewport {
  position-area: none;
  inset: max(12px, var(--dsh-frame-overlay-top, 12px)) 12px 12px;
  margin: 0;
  align-self: safe start;
  justify-self: safe end;
}
[data-dsh-status-bar] .panel-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 8px;
  color: var(--dsw-alias-label-primary, #0f1115);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}
[data-dsh-status-bar] .title-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
[data-dsh-status-bar] .title-label .ic {
  width: 14px;
  height: 14px;
  flex: none;
}
[data-dsh-status-bar] .title-value {
  color: var(--dsw-alias-label-primary, #0f1115);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
[data-dsh-status-bar] .title-value.is-warn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dsh-sb-warn-text);
}
[data-dsh-status-bar] .title-rule {
  margin-bottom: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, #0000001a);
}
[data-dsh-status-bar] .details {
  display: grid;
  grid-template-columns: minmax(76px, auto) minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
}
[data-dsh-status-bar] .details dt {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .details dd {
  margin: 0;
  text-align: right;
  color: var(--dsw-alias-label-primary, #0f1115);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
[data-dsh-status-bar] .change-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
[data-dsh-status-bar] .change-list li {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
[data-dsh-status-bar] .badge {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 16px;
  border-radius: 4px;
  background: var(--dsh-sb-badge-bg);
  font-family: var(--dsh-font-family-code-default, monospace);
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .badge-m {
  color: var(--dsh-sb-warn-text);
}
[data-dsh-status-bar] .badge-a {
  color: var(--dsh-sb-success-text);
}
[data-dsh-status-bar] .badge-d {
  color: var(--dsh-sb-error-text);
}
[data-dsh-status-bar] .change-list code {
  min-width: 0;
  font-family: var(--dsh-font-family-code-default, monospace);
  font-size: 12px;
  color: var(--dsw-alias-label-primary, #0f1115);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
[data-dsh-status-bar] .change-more {
  grid-column: 1 / -1;
  color: var(--dsw-alias-label-secondary, #61666b);
  font-size: 11px;
  line-height: 1.4;
}
[data-dsh-status-bar] .sparkline {
  display: inline-flex;
  align-items: center;
  color: var(--dsw-alias-brand-primary, #4176e6);
}
[data-dsh-status-bar] .sparkline svg {
  display: block;
  width: 96px;
  height: 24px;
}
[data-dsh-status-bar] .offline-note {
  margin: 8px 0 0;
  padding: 6px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsh-sb-warn-bg);
  color: var(--dsh-sb-warn-text);
  font-size: 12px;
  line-height: 18px;
}
`;

    "use strict";
const STYLE_SETTINGS = `
[data-dsh-status-bar] .settings-frame {
  width: min(860px, 100%);
  height: 700px;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dsw-alias-border-l2, #0000001a);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-base, #fff);
  overflow: hidden;
}
[data-dsh-status-bar] .settings-head {
  flex: none;
  padding: 22px 24px 14px;
}
[data-dsh-status-bar] .settings-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
[data-dsh-status-bar] .settings-title {
  margin: 0;
  font-family: var(--dsh-font-family-text-default, sans-serif);
  font-size: 19px;
  line-height: 1.3;
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .settings-sub {
  margin: 6px 0 0;
  max-width: 60ch;
  font-size: 12px;
  line-height: 1.55;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .settings-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2, #0000001a);
  border-radius: var(--dsw-radius-sm, 8px);
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .settings-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 0 24px 22px;
}
[data-dsh-status-bar] .settings-card {
  border: 1px solid var(--dsw-alias-border-l1, #0000000a);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-card-fill, #fafafa);
  padding: 6px 14px;
}
[data-dsh-status-bar] .card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  padding: 10px 0 6px;
}
[data-dsh-status-bar] .card-head h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .card-hint {
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .item-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
[data-dsh-status-bar] .item-row {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto auto auto;
  grid-template-areas: "icon text preview order switch";
  align-items: center;
  gap: 12px;
  padding: 9px 0;
  border-top: 1px solid var(--dsw-alias-border-l1, #0000000a);
}
[data-dsh-status-bar] .item-row:first-child {
  border-top: 0;
}
[data-dsh-status-bar] .item-icon {
  grid-area: icon;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .item-icon svg {
  width: 14px;
  height: 14px;
}
[data-dsh-status-bar] .item-text {
  grid-area: text;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
[data-dsh-status-bar] .item-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .item-sub {
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .item-preview {
  grid-area: preview;
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border: 1px solid var(--dsw-alias-border-l1, #0000000a);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-base, #fff);
  font-family: var(--dsh-font-family-code-default, monospace);
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #61666b);
  white-space: nowrap;
}
[data-dsh-status-bar] .item-row[data-enabled="false"] .item-name,
[data-dsh-status-bar] .item-row[data-enabled="false"] .item-icon {
  opacity: 0.62;
}
[data-dsh-status-bar] .item-order {
  grid-area: order;
  display: inline-flex;
  gap: 2px;
}
[data-dsh-status-bar] .icon-btn {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #61666b);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
[data-dsh-status-bar] .icon-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, #2631480f);
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .icon-btn:focus-visible {
  outline: none;
  box-shadow: var(--dsh-sb-focus-ring);
}
[data-dsh-status-bar] .icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
[data-dsh-status-bar] .switch {
  grid-area: switch;
  position: relative;
  flex: none;
  width: 36px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, #0000001f);
  cursor: pointer;
  transition: background 0.15s ease;
}
[data-dsh-status-bar] .switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-switch-thumb, #fff);
  box-shadow: var(--dsw-shadow-lv1, 0 2px 4px #0000000d);
  transition: transform 0.15s ease;
}
[data-dsh-status-bar] .switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary, #4176e6);
}
[data-dsh-status-bar] .switch[aria-checked="true"]::after {
  transform: translateX(16px);
}
[data-dsh-status-bar] .switch:focus-visible {
  outline: none;
  box-shadow: var(--dsh-sb-focus-ring);
}
[data-dsh-status-bar] .field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 0;
  border-top: 1px solid var(--dsw-alias-border-l1, #0000000a);
}
[data-dsh-status-bar] .field-row:first-child {
  border-top: 0;
}
[data-dsh-status-bar] .field-text {
  min-width: 0;
}
[data-dsh-status-bar] .field-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .field-sub {
  margin-top: 1px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .segmented {
  flex: none;
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l1, #0000000a);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-base, #fff);
}
[data-dsh-status-bar] .segmented button {
  height: 26px;
  padding: 0 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #61666b);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  white-space: nowrap;
}
[data-dsh-status-bar] .segmented button:hover {
  background: var(--dsw-alias-interactive-bg-hover, #2631480f);
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .segmented button:focus-visible {
  outline: none;
  box-shadow: var(--dsh-sb-focus-ring);
}
[data-dsh-status-bar] .segmented button[aria-checked="true"] {
  background: var(--dsw-alias-card-fill, #fafafa);
  color: var(--dsw-alias-label-primary, #0f1115);
  box-shadow: var(--dsw-elevation-panel, 0 0 0 0.5px #00000029);
}
[data-dsh-status-bar] .settings-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 2px 2px 0;
}
[data-dsh-status-bar] .save-state {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, #61666b);
}
[data-dsh-status-bar] .save-state.is-bump {
  color: var(--dsw-alias-label-primary, #0f1115);
}
[data-dsh-status-bar] .save-state.is-error {
  color: var(--dsh-sb-warn-text);
}
@media (max-width: 768px) {
  [data-dsh-status-bar] .settings-frame {
    height: auto;
    max-height: none;
  }
  [data-dsh-status-bar] .settings-scroll {
    overflow-y: visible;
  }
  [data-dsh-status-bar] .item-row {
    grid-template-columns: 20px minmax(0, 1fr) auto;
    grid-template-areas: "icon text switch" "icon preview order";
    row-gap: 6px;
  }
  [data-dsh-status-bar] .item-order {
    justify-self: start;
  }
  [data-dsh-status-bar] .switch {
    justify-self: end;
  }
  [data-dsh-status-bar] .field-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  [data-dsh-status-bar] .panel {
    width: min(380px, 100%);
  }
}
@media (max-width: 390px) {
  [data-dsh-status-bar] .settings-head {
    padding: 16px 14px 10px;
  }
  [data-dsh-status-bar] .settings-scroll {
    padding: 0 12px 16px;
  }
  [data-dsh-status-bar] .settings-card {
    padding: 4px 10px;
  }
  [data-dsh-status-bar] .item-row {
    gap: 8px;
  }
  [data-dsh-status-bar] .item-sub {
    display: none;
  }
  [data-dsh-status-bar] .segmented {
    flex-wrap: wrap;
  }
  [data-dsh-status-bar] .panel {
    padding: 12px;
  }
  [data-dsh-status-bar] .details {
    grid-template-columns: minmax(64px, auto) minmax(0, 1fr);
    gap: 6px 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-dsh-status-bar] * {
    animation: none !important;
    transition: none !important;
  }
}
`;

    "use strict";
const STYLES = [STYLE_PILL, STYLE_PANEL, STYLE_SETTINGS].join('\n');

    "use strict";
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function pad2(value) {
    return value < 10 ? '0' + value : String(value);
}
function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    if (totalSec < 60)
        return totalSec + 's';
    const minutes = Math.floor(totalSec / 60);
    if (minutes < 60)
        return minutes + 'm';
    const hours = Math.floor(minutes / 60);
    if (hours < 24)
        return hours + 'h ' + (minutes % 60) + 'm';
    const days = Math.floor(hours / 24);
    return days + 'd ' + (hours % 24) + 'h';
}
function formatClockTime(timestamp, withSeconds) {
    if (!Number.isFinite(timestamp) || timestamp <= 0)
        return '—';
    const date = new Date(timestamp);
    const base = pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    return withSeconds ? base + ':' + pad2(date.getSeconds()) : base;
}
function formatStartTime(timestamp, now) {
    if (!Number.isFinite(timestamp) || timestamp <= 0)
        return '—';
    const date = new Date(timestamp);
    const today = new Date(now);
    const sameDay = date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();
    const time = pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    if (sameDay)
        return time;
    return pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' + time;
}
function formatDate(now) {
    if (!Number.isFinite(now) || now <= 0)
        return '—';
    const date = new Date(now);
    const day = date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
    return day + ' ' + WEEKDAY_NAMES[date.getDay()];
}
function formatTimeZone(now) {
    try {
        if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function')
            return '—';
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (typeof zone !== 'string' || zone === '')
            return '—';
        if (!Number.isFinite(now) || now <= 0)
            return zone;
        const offset = -new Date(now).getTimezoneOffset();
        const sign = offset >= 0 ? '+' : '-';
        const abs = Math.abs(offset);
        const minutes = abs % 60;
        return zone + ' (UTC' + sign + Math.floor(abs / 60) + (minutes > 0 ? ':' + pad2(minutes) : '') + ')';
    }
    catch {
        return '—';
    }
}
function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0)
        return '—';
    if (bytes === 0)
        return '0 B';
    const gb = bytes / 1073741824;
    if (gb >= 1)
        return gb.toFixed(1) + ' GB';
    return Math.round(bytes / 1048576) + ' MB';
}
function formatRate(bytesPerSec) {
    if (bytesPerSec === null || !Number.isFinite(bytesPerSec) || bytesPerSec < 0)
        return '—';
    if (bytesPerSec < 1024)
        return Math.round(bytesPerSec) + ' B/s';
    if (bytesPerSec < 1048576)
        return (bytesPerSec / 1024).toFixed(1) + ' KB/s';
    if (bytesPerSec < 1073741824)
        return (bytesPerSec / 1048576).toFixed(1) + ' MB/s';
    return (bytesPerSec / 1073741824).toFixed(1) + ' GB/s';
}
function formatRateCompact(bytesPerSec) {
    if (bytesPerSec === null || !Number.isFinite(bytesPerSec) || bytesPerSec < 0)
        return '—';
    if (bytesPerSec < 1024)
        return Math.round(bytesPerSec) + 'B';
    if (bytesPerSec < 1048576)
        return Math.round(bytesPerSec / 1024) + 'K';
    if (bytesPerSec < 1073741824)
        return (bytesPerSec / 1048576).toFixed(1) + 'M';
    return (bytesPerSec / 1073741824).toFixed(1) + 'G';
}
function batteryStateText(state) {
    if (state === 'charging')
        return TEXT.batteryStateCharging;
    if (state === 'discharging')
        return TEXT.batteryStateDischarging;
    if (state === 'full')
        return TEXT.batteryStateFull;
    if (state === 'ac')
        return TEXT.batteryStateAc;
    return '—';
}
function batteryRemainingText(minutes) {
    if (minutes === null || !Number.isFinite(minutes) || minutes <= 0)
        return '—';
    const total = Math.round(minutes);
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours > 0)
        return hours + 'h ' + mins + 'm';
    return mins + 'm';
}
function formatLoad(value) {
    return Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '—';
}
function formatLoads(system) {
    const entries = [
        ['1m', system.load1],
        ['5m', system.load5],
        ['15m', system.load15],
    ];
    if (entries.every((entry) => entry[1] === null))
        return '—';
    return entries.map((entry) => entry[0] + ' ' + (entry[1] === null ? '—' : formatLoad(entry[1]))).join(' · ');
}
function formatUptime(seconds) {
    if (seconds === null || !Number.isFinite(seconds) || seconds < 0)
        return '—';
    const total = Math.floor(seconds);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days > 0)
        return days + 'd ' + hours + 'h';
    if (hours > 0)
        return hours + 'h ' + minutes + 'm';
    if (minutes > 0)
        return minutes + 'm';
    return total + 's';
}
function formatStatDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0)
        return '—';
    const seconds = ms / 1000;
    if (seconds < 60)
        return String(Math.round(seconds * 10) / 10) + 's';
    const whole = Math.round(seconds);
    return Math.floor(whole / 60) + 'm' + (whole % 60) + 's';
}
function formatSpeed(tokens, ms) {
    if (!Number.isFinite(tokens) || !Number.isFinite(ms) || tokens <= 0 || ms <= 0)
        return '—';
    const tps = tokens / (ms / 1000);
    if (!Number.isFinite(tps))
        return '—';
    if (tps >= 1000)
        return (tps / 1000).toFixed(1) + 'k tok/s';
    return Math.round(tps) + ' tok/s';
}
function formatLastCommit(commit, now) {
    if (commit === null)
        return '—';
    const subject = commit.subject === '' ? '—' : commit.subject;
    return commit.hash + ' · ' + formatStartTime(commit.time, now) + ' · ' + subject;
}
function statNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function normalizeSessionStats(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return null;
    const src = raw;
    return {
        turns: statNumber(src.turns),
        steps: statNumber(src.steps),
        llmMs: statNumber(src.llmMs),
        toolMs: statNumber(src.toolMs),
        ttftMs: statNumber(src.ttftMs),
        ttftSteps: statNumber(src.ttftSteps),
        decodeMs: statNumber(src.decodeMs),
        decodeTokens: statNumber(src.decodeTokens),
    };
}
function platformLabel(platform) {
    if (platform === 'darwin')
        return 'macOS';
    if (platform === 'win32')
        return 'Windows';
    if (platform === 'linux')
        return 'Linux';
    return platform === '' ? '—' : platform;
}
function basenameOf(path) {
    if (path === null || path === '')
        return '';
    const parts = path.split(/[\\/]/).filter((part) => part !== '');
    return parts.length > 0 ? parts[parts.length - 1] : '';
}
function isEnabled(config, id) {
    const item = config.items.find((entry) => entry.id === id);
    return item !== undefined && item.enabled;
}
function gitStateText(state) {
    if (state === 'no-cwd')
        return TEXT.noCwd;
    if (state === 'not-repo')
        return TEXT.notRepo;
    if (state === 'error')
        return TEXT.gitUnavailable;
    return '';
}
function gitSummaryLabel(snapshot) {
    if (snapshot.gitState !== 'ok' || snapshot.git === null)
        return gitStateText(snapshot.gitState);
    const branch = snapshot.git.branch !== null ? snapshot.git.branch : snapshot.git.detached ? TEXT.detached : 'git';
    return branch + ' · ' + snapshot.git.counts.total + ' 变更';
}
function cpuValueText(snapshot) {
    const pct = snapshot.system.cpuPct;
    return pct === null ? '—' : pct + '%';
}
function connectionStatusText(offline, keepLast) {
    if (!offline)
        return TEXT.online;
    return keepLast ? TEXT.offlineReconnecting : TEXT.offlineNoRetain;
}
function hasRetainedData(snapshot, offline, config) {
    return snapshot !== null && (!offline || config.keepLastWhileOffline);
}
function connectionReadout(offline, keepLast) {
    return { full: connectionStatusText(offline, keepLast), compact: offline ? TEXT.offlineShort : TEXT.online };
}
function valueReadout(value) {
    return { full: value, compact: value };
}
function gitReadout(snapshot) {
    const compact = snapshot.gitState === 'ok' && snapshot.git !== null ? String(snapshot.git.counts.total) : '—';
    return { full: gitSummaryLabel(snapshot), compact };
}
function cpuReadout(snapshot) {
    const value = cpuValueText(snapshot);
    return { full: TEXT.cpu + ' ' + value, compact: value };
}
function sessionReadout(snapshot, now) {
    return valueReadout(formatDuration(Math.max(0, now - snapshot.session.createdAt)));
}
function memoryReadout(snapshot) {
    const value = snapshot.system.memUsedPct + '%';
    return { full: TEXT.memory + ' ' + value, compact: value };
}
function diskReadout(snapshot) {
    if (snapshot.disk === null)
        return { full: TEXT.diskTitle + ' —', compact: '—' };
    const value = snapshot.disk.usedPct + '%';
    return { full: TEXT.diskTitle + ' ' + value, compact: value };
}
function batteryReadout(snapshot) {
    if (snapshot.battery === null)
        return { full: TEXT.batteryTitle + ' —', compact: '—' };
    const value = snapshot.battery.pct + '%';
    const prefix = snapshot.battery.state === 'charging' ? TEXT.batteryStateCharging : TEXT.batteryTitle;
    return { full: prefix + ' ' + value, compact: value };
}
function networkReadout(snapshot) {
    const net = snapshot.network;
    if (net === null || net.rxRateBps === null || net.txRateBps === null) {
        return { full: TEXT.networkTitle + ' —', compact: '—' };
    }
    return {
        full: '↑ ' + formatRate(net.txRateBps) + ' · ↓ ' + formatRate(net.rxRateBps),
        compact: formatRateCompact(net.txRateBps) + '/' + formatRateCompact(net.rxRateBps),
    };
}
function dataReadout(id, snapshot, now) {
    if (id === 'git')
        return gitReadout(snapshot);
    if (id === 'cpu')
        return cpuReadout(snapshot);
    if (id === 'session')
        return sessionReadout(snapshot, now);
    if (id === 'memory')
        return memoryReadout(snapshot);
    if (id === 'disk')
        return diskReadout(snapshot);
    if (id === 'battery')
        return batteryReadout(snapshot);
    if (id === 'network')
        return networkReadout(snapshot);
    return valueReadout(formatClockTime(now, false));
}
function pillReadout(id, snapshot, offline, config, now) {
    if (id === 'connection')
        return connectionReadout(offline, config.keepLastWhileOffline);
    if (id === 'clock') {
        const value = formatClockTime(now, false);
        return { full: value, compact: value };
    }
    if (offline && !config.keepLastWhileOffline)
        return { full: '—', compact: '—' };
    if (snapshot === null)
        return { full: '—', compact: '—' };
    return dataReadout(id, snapshot, now);
}
function errorText(error) {
    if (error instanceof Error && error.message !== '')
        return error.message;
    if (typeof error === 'string' && error !== '')
        return error;
    return '未知错误';
}

    "use strict";
const ITEM_IDS = ['git', 'cpu', 'session', 'memory', 'clock', 'connection', 'disk', 'battery', 'network'];
const POLL_OPTIONS = [2000, 5000, 10000, 30000];
const POLL_LABELS = { 2000: '2s', 5000: '5s', 10000: '10s', 30000: '30s' };
const DEFAULT_ENABLED = {
    git: true,
    cpu: true,
    session: true,
    memory: false,
    clock: false,
    connection: false,
    disk: false,
    battery: false,
    network: false,
};
function createDefaultConfig() {
    return {
        version: 1,
        mode: 'full',
        pollMs: 5000,
        keepLastWhileOffline: true,
        items: ITEM_IDS.map((id) => ({ id, enabled: DEFAULT_ENABLED[id] })),
    };
}
function isItemId(value) {
    return typeof value === 'string' && ITEM_IDS.indexOf(value) >= 0;
}
function isPollMs(value) {
    return typeof value === 'number' && POLL_OPTIONS.indexOf(value) >= 0;
}
function normalizeItemEntry(entry) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry))
        return null;
    const row = entry;
    if (!isItemId(row.id))
        return null;
    const enabled = typeof row.enabled === 'boolean' ? row.enabled : DEFAULT_ENABLED[row.id];
    return { id: row.id, enabled };
}
function normalizeItems(raw) {
    if (!Array.isArray(raw))
        return null;
    const items = [];
    const seen = [];
    for (const entry of raw) {
        const item = normalizeItemEntry(entry);
        if (item === null || seen.indexOf(item.id) >= 0)
            continue;
        seen.push(item.id);
        items.push(item);
    }
    return items;
}
function appendMissingItems(items) {
    for (const fallback of createDefaultConfig().items) {
        if (items.every((item) => item.id !== fallback.id))
            items.push(fallback);
    }
    return items;
}
function normalizeConfig(raw) {
    const out = createDefaultConfig();
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return out;
    const src = raw;
    if (src.mode === 'full' || src.mode === 'compact')
        out.mode = src.mode;
    if (isPollMs(src.pollMs))
        out.pollMs = src.pollMs;
    if (typeof src.keepLastWhileOffline === 'boolean')
        out.keepLastWhileOffline = src.keepLastWhileOffline;
    const items = normalizeItems(src.items);
    if (items !== null)
        out.items = appendMissingItems(items);
    return out;
}
const configStore = {
    state: {
        config: createDefaultConfig(),
        loaded: false,
        loading: false,
        loadError: '',
        saving: false,
        saveState: 'idle',
        saveError: '',
        lastSaved: createDefaultConfig(),
    },
    listeners: [],
};
function getConfigState() {
    return configStore.state;
}
function subscribeConfig(listener) {
    configStore.listeners.push(listener);
    return () => {
        const index = configStore.listeners.indexOf(listener);
        if (index >= 0)
            configStore.listeners.splice(index, 1);
    };
}
function emitConfig(next) {
    configStore.state = next;
    for (const listener of configStore.listeners.slice()) {
        try {
            listener();
        }
        catch {
        }
    }
}
function ensureConfigLoaded() {
    const current = configStore.state;
    if (current.loaded || current.loading)
        return;
    emitConfig({ ...current, loading: true, loadError: '' });
    void apiFetchConfig()
        .then((config) => {
        emitConfig({
            ...configStore.state,
            config,
            lastSaved: config,
            loaded: true,
            loading: false,
            loadError: '',
            saveState: 'saved',
            saveError: '',
        });
    })
        .catch((error) => {
        emitConfig({
            ...configStore.state,
            config: createDefaultConfig(),
            lastSaved: createDefaultConfig(),
            loading: false,
            loadError: errorText(error),
        });
    });
}
let saveSeq = 0;
let saveChain = Promise.resolve();
function commitConfig(nextConfig) {
    const seq = ++saveSeq;
    emitConfig({ ...configStore.state, config: nextConfig, saving: true, saveState: 'saving', saveError: '' });
    saveChain = saveChain.then(async () => {
        try {
            const saved = await apiSaveConfig(nextConfig);
            const base = { ...configStore.state, lastSaved: saved, loaded: true };
            if (seq !== saveSeq) {
                emitConfig(base);
                return;
            }
            emitConfig({ ...base, config: saved, saving: false, saveState: 'saved', saveError: '' });
        }
        catch (error) {
            if (seq !== saveSeq)
                return;
            emitConfig({
                ...configStore.state,
                config: configStore.state.lastSaved,
                saving: false,
                saveState: 'error',
                saveError: errorText(error),
            });
        }
    });
}
function resetConfigToDefault() {
    commitConfig(createDefaultConfig());
}
function useConfigState() {
    const [state, setState] = useState(() => getConfigState());
    useEffect(() => {
        const unsubscribe = subscribeConfig(() => setState(getConfigState()));
        ensureConfigLoaded();
        return unsubscribe;
    }, []);
    return state;
}
const runtimeStore = {
    state: { snapshot: null, offline: false, receivedAt: 0 },
    listeners: [],
};
function getRuntimeState() {
    return runtimeStore.state;
}
function subscribeRuntime(listener) {
    runtimeStore.listeners.push(listener);
    return () => {
        const index = runtimeStore.listeners.indexOf(listener);
        if (index >= 0)
            runtimeStore.listeners.splice(index, 1);
    };
}
function setRuntimeState(next) {
    runtimeStore.state = next;
    for (const listener of runtimeStore.listeners.slice()) {
        try {
            listener();
        }
        catch {
        }
    }
}
function useRuntimeState() {
    const [state, setState] = useState(() => getRuntimeState());
    useEffect(() => {
        const unsubscribe = subscribeRuntime(() => setState(getRuntimeState()));
        return unsubscribe;
    }, []);
    return state;
}

    "use strict";
const API_BASE = '/my-status-bar/api';
const SNAPSHOT_TIMEOUT_MS = 4000;
const CONFIG_TIMEOUT_MS = 6000;
function apiErrorMessage(raw) {
    if (typeof raw === 'string')
        return raw;
    if (raw === null || typeof raw !== 'object')
        return '';
    const message = raw.message;
    return typeof message === 'string' ? message : '';
}
function apiBodyMessage(body, fallback) {
    if (body === null || typeof body !== 'object')
        return fallback;
    const source = body;
    const fromError = apiErrorMessage(source.error);
    if (fromError !== '')
        return fromError;
    const fromBody = apiErrorMessage(source.message);
    return fromBody === '' ? fallback : fromBody;
}
function apiRequest(path, init, timeoutMs, fallback) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const external = init?.signal ?? undefined;
    const onAbort = () => controller.abort();
    if (external !== undefined && external !== null) {
        if (external.aborted)
            controller.abort();
        else
            external.addEventListener('abort', onAbort, { once: true });
    }
    const headers = { accept: 'application/json', ...(init?.headers ?? {}) };
    return fetch(API_BASE + path, {
        ...(init ?? {}),
        headers,
        signal: controller.signal,
        credentials: 'same-origin',
        cache: 'no-store',
    })
        .then(async (response) => {
        let body = null;
        try {
            body = await response.json();
        }
        catch {
            body = null;
        }
        if (!response.ok || body === null || typeof body !== 'object' || body.ok !== true) {
            throw new Error(apiBodyMessage(body, fallback));
        }
        return body.value;
    })
        .finally(() => {
        clearTimeout(timer);
        if (external !== undefined && external !== null)
            external.removeEventListener('abort', onAbort);
    });
}
function asNumber(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function asNullableNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
function asString(value, fallback) {
    return typeof value === 'string' ? value : fallback;
}
function isObjectRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function normalizeCounts(raw) {
    const src = isObjectRecord(raw) ? raw : {};
    return {
        modified: asNumber(src.modified, 0),
        added: asNumber(src.added, 0),
        deleted: asNumber(src.deleted, 0),
        untracked: asNumber(src.untracked, 0),
        staged: asNumber(src.staged, 0),
        unstaged: asNumber(src.unstaged, 0),
        total: asNumber(src.total, 0),
    };
}
function normalizeGitFiles(raw) {
    if (!Array.isArray(raw))
        return [];
    const files = [];
    for (const entry of raw) {
        if (files.length >= 8)
            break;
        if (!isObjectRecord(entry) || typeof entry.path !== 'string')
            continue;
        files.push({ path: entry.path, status: asString(entry.status, 'M') });
    }
    return files;
}
function normalizeLastCommit(raw) {
    if (!isObjectRecord(raw))
        return null;
    if (typeof raw.hash !== 'string' || raw.hash === '')
        return null;
    if (typeof raw.time !== 'number' || !Number.isFinite(raw.time))
        return null;
    return {
        hash: raw.hash,
        time: raw.time,
        subject: asString(raw.subject, ''),
    };
}
function normalizeGit(raw) {
    if (!isObjectRecord(raw))
        return null;
    return {
        root: asString(raw.root, ''),
        repo: asString(raw.repo, ''),
        branch: typeof raw.branch === 'string' ? raw.branch : null,
        upstream: typeof raw.upstream === 'string' && raw.upstream !== '' ? raw.upstream : null,
        detached: raw.detached === true,
        ahead: asNumber(raw.ahead, 0),
        behind: asNumber(raw.behind, 0),
        counts: normalizeCounts(raw.counts),
        files: normalizeGitFiles(raw.files),
        lastCommit: normalizeLastCommit(raw.lastCommit),
    };
}
function normalizeCpuHistory(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const entry of raw) {
        if (typeof entry !== 'number' || !Number.isFinite(entry))
            continue;
        out.push(Math.max(0, Math.min(100, Math.round(entry))));
    }
    return out.slice(-12);
}
function normalizeSystem(raw) {
    const src = isObjectRecord(raw) ? raw : {};
    return {
        cpuPct: asNullableNumber(src.cpuPct),
        cpuCount: asNumber(src.cpuCount, 0),
        load1: asNullableNumber(src.load1),
        load5: asNullableNumber(src.load5),
        load15: asNullableNumber(src.load15),
        memUsedPct: asNumber(src.memUsedPct, 0),
        memUsedBytes: asNumber(src.memUsedBytes, 0),
        memFreeBytes: asNullableNumber(src.memFreeBytes),
        memTotalBytes: asNumber(src.memTotalBytes, 0),
        platform: asString(src.platform, ''),
        cpuModel: typeof src.cpuModel === 'string' ? src.cpuModel : null,
        uptimeSec: asNullableNumber(src.uptimeSec),
        cpuHistory: normalizeCpuHistory(src.cpuHistory),
    };
}
function normalizeSession(raw) {
    if (!isObjectRecord(raw))
        throw new Error('状态栏会话数据缺失');
    if (typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt)) {
        throw new Error('状态栏会话开始时间缺失');
    }
    return {
        id: asString(raw.id, ''),
        createdAt: raw.createdAt,
        cwd: typeof raw.cwd === 'string' ? raw.cwd : null,
    };
}
function normalizeGitState(raw) {
    if (raw === 'ok' || raw === 'no-cwd' || raw === 'not-repo' || raw === 'error')
        return raw;
    return 'error';
}
function normalizeDisk(raw) {
    if (!isObjectRecord(raw))
        return null;
    return {
        usedPct: Math.max(0, Math.min(100, Math.round(asNumber(raw.usedPct, 0)))),
        usedBytes: asNumber(raw.usedBytes, 0),
        freeBytes: asNumber(raw.freeBytes, 0),
        totalBytes: asNumber(raw.totalBytes, 0),
        mount: asString(raw.mount, ''),
    };
}
function batteryStateOf(raw) {
    if (raw === 'charging' || raw === 'discharging' || raw === 'full' || raw === 'ac' || raw === 'unknown')
        return raw;
    return 'unknown';
}
function normalizeBattery(raw) {
    if (!isObjectRecord(raw))
        return null;
    return {
        pct: Math.max(0, Math.min(100, Math.round(asNumber(raw.pct, 0)))),
        state: batteryStateOf(raw.state),
        remainingMin: asNullableNumber(raw.remainingMin),
        source: asString(raw.source, ''),
    };
}
function normalizeNetwork(raw) {
    if (!isObjectRecord(raw))
        return null;
    return {
        iface: asString(raw.iface, ''),
        rxBytes: asNumber(raw.rxBytes, 0),
        txBytes: asNumber(raw.txBytes, 0),
        rxRateBps: asNullableNumber(raw.rxRateBps),
        txRateBps: asNullableNumber(raw.txRateBps),
    };
}
function normalizeSnapshot(raw) {
    if (!isObjectRecord(raw))
        throw new Error('状态栏数据格式异常');
    return {
        sampledAt: asNumber(raw.sampledAt, Date.now()),
        session: normalizeSession(raw.session),
        system: normalizeSystem(raw.system),
        git: normalizeGit(raw.git),
        gitState: normalizeGitState(raw.gitState),
        disk: normalizeDisk(raw.disk),
        battery: normalizeBattery(raw.battery),
        network: normalizeNetwork(raw.network),
    };
}
function apiFetchSnapshot(sessionId, signal) {
    const path = '/snapshot?sessionId=' + encodeURIComponent(sessionId);
    return apiRequest(path, { method: 'GET', signal }, SNAPSHOT_TIMEOUT_MS, '状态栏数据获取失败').then(normalizeSnapshot);
}
function apiFetchConfig() {
    return apiRequest('/config', { method: 'GET' }, CONFIG_TIMEOUT_MS, '配置读取失败').then(normalizeConfig);
}
function apiSaveConfig(config) {
    return apiRequest('/config', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ config }),
    }, CONFIG_TIMEOUT_MS, '配置保存失败').then(normalizeConfig);
}

    "use strict";
let dialogCounter = 0;
function containsNode(ref, target) {
    if (target === null)
        return false;
    const el = ref.current;
    if (el === null || el === undefined || typeof el.contains !== 'function')
        return false;
    return el.contains(target);
}
function useDialog() {
    const [open, setOpen] = useState(false);
    const ids = useState(() => {
        dialogCounter += 1;
        return { panelId: 'my-status-bar-panel-' + dialogCounter, anchorName: '--dsh-sb-anchor-' + dialogCounter };
    })[0];
    const rootRef = useRef(null);
    const panelRef = useRef(null);
    useEffect(() => {
        if (!open)
            return;
        const onKeyDown = (event) => {
            if (event.key === 'Escape')
                setOpen(false);
        };
        const onOutside = (event) => {
            if (containsNode(rootRef, event.target) || containsNode(panelRef, event.target))
                return;
            setOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('pointerdown', onOutside, true);
        document.addEventListener('click', onOutside, true);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('pointerdown', onOutside, true);
            document.removeEventListener('click', onOutside, true);
        };
    }, [open]);
    return { open, setOpen, rootRef, panelRef, panelId: ids.panelId, anchorName: ids.anchorName };
}

    "use strict";
function isHidden() {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}
const OFFLINE_FAILURE_THRESHOLD = 2;
class SnapshotPoller {
    sessionId;
    pollMs;
    runtime;
    handlers;
    disposed = false;
    timer = null;
    controller = null;
    seq = 0;
    lastSuccessAt = 0;
    failCount = 0;
    offlineFlag = false;
    cleanups = [];
    constructor(sessionId, pollMs, runtime, handlers) {
        this.sessionId = sessionId;
        this.pollMs = pollMs;
        this.runtime = runtime;
        this.handlers = handlers;
    }
    start() {
        this.bindConnection();
        this.cleanups.push(this.runtime.subscribeReset(() => this.trigger()));
        if (typeof window !== 'undefined') {
            this.addWindow('online', () => this.trigger());
            this.addWindow('offline', () => this.trigger());
            this.addWindow('focus', () => this.trigger());
            this.addWindow('pageshow', () => this.trigger());
        }
        if (typeof document !== 'undefined') {
            const handler = () => this.onVisibility();
            document.addEventListener('visibilitychange', handler);
            this.cleanups.push(() => document.removeEventListener('visibilitychange', handler));
        }
        if (!isHidden())
            void this.refresh();
    }
    stop() {
        this.disposed = true;
        this.clearTimer();
        if (this.controller !== null)
            this.controller.abort();
        this.controller = null;
        for (const cleanup of this.cleanups.splice(0)) {
            try {
                cleanup();
            }
            catch {
            }
        }
    }
    clearTimer() {
        if (this.timer === null)
            return;
        clearTimeout(this.timer);
        this.timer = null;
    }
    addWindow(event, handler) {
        window.addEventListener(event, handler);
        this.cleanups.push(() => window.removeEventListener(event, handler));
    }
    bindConnection() {
        const connection = this.runtime.connection;
        if (connection === null || connection === undefined)
            return;
        const offState = connection.state?.subscribe?.(() => this.trigger());
        if (typeof offState === 'function')
            this.cleanups.push(offState);
        const offGeneration = connection.generation?.subscribe?.(() => this.trigger());
        if (typeof offGeneration === 'function')
            this.cleanups.push(offGeneration);
    }
    trigger() {
        if (this.disposed || isHidden())
            return;
        void this.refresh();
    }
    onVisibility() {
        if (this.disposed)
            return;
        if (isHidden()) {
            this.clearTimer();
            return;
        }
        const stale = Date.now() - this.lastSuccessAt >= this.pollMs;
        if (stale || this.offlineFlag)
            this.trigger();
        else
            this.schedule();
    }
    schedule() {
        if (this.disposed || isHidden())
            return;
        this.clearTimer();
        const delay = this.offlineFlag ? Math.max(this.pollMs, 10000) : this.pollMs;
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.refresh();
        }, delay);
    }
    isStale(mySeq) {
        return this.disposed || mySeq !== this.seq;
    }
    beginRequest() {
        this.clearTimer();
        if (this.controller !== null)
            this.controller.abort();
        const ac = new AbortController();
        this.controller = ac;
        return { ac, mySeq: ++this.seq };
    }
    async refresh() {
        if (this.disposed)
            return;
        const { ac, mySeq } = this.beginRequest();
        const startedAt = Date.now();
        try {
            const snapshot = await apiFetchSnapshot(this.sessionId, ac.signal);
            if (this.isStale(mySeq))
                return;
            this.lastSuccessAt = Date.now();
            const latencyMs = Math.max(0, this.lastSuccessAt - startedAt);
            this.failCount = 0;
            this.offlineFlag = false;
            this.handlers.onSnapshot(snapshot, this.lastSuccessAt, latencyMs);
        }
        catch (error) {
            if (this.isStale(mySeq))
                return;
            this.failCount += 1;
            if (this.failCount >= OFFLINE_FAILURE_THRESHOLD)
                this.offlineFlag = true;
            this.handlers.onFailure(errorText(error), Math.max(0, Date.now() - startedAt), this.offlineFlag);
        }
        finally {
            if (this.controller === ac)
                this.controller = null;
            if (!this.isStale(mySeq))
                this.schedule();
        }
    }
}
function useSnapshot(sessionId, pollMs, runtime) {
    const [state, setState] = useState(() => ({
        snapshot: null,
        offline: false,
        receivedAt: 0,
        loading: true,
        error: '',
        latencyMs: null,
    }));
    useEffect(() => {
        if (sessionId === '')
            return;
        const poller = new SnapshotPoller(sessionId, pollMs, runtime, {
            onSnapshot: (snapshot, receivedAt, latencyMs) => setState({ snapshot, offline: false, receivedAt, loading: false, error: '', latencyMs }),
            onFailure: (message, latencyMs, offline) => setState((prev) => ({
                ...prev,
                offline: offline || prev.offline,
                loading: false,
                error: message,
                latencyMs,
            })),
        });
        poller.start();
        return () => poller.stop();
    }, [sessionId, pollMs, runtime]);
    useEffect(() => {
        setRuntimeState({ snapshot: state.snapshot, offline: state.offline, receivedAt: state.receivedAt });
    }, [state.snapshot, state.offline, state.receivedAt]);
    return state;
}

    "use strict";
function renderDetails(rows) {
    const children = [];
    for (const [label, value] of rows) {
        children.push(createElement('dt', { key: 'dt-' + label }, label));
        children.push(createElement('dd', { key: 'dd-' + label }, value));
    }
    return createElement('dl', { className: 'details' }, ...children);
}
function badgeClass(status) {
    if (status === 'M')
        return 'badge badge-m';
    if (status === 'A')
        return 'badge badge-a';
    if (status === 'D')
        return 'badge badge-d';
    return 'badge';
}
function renderChangeList(git) {
    const shown = git.files.slice(0, 5);
    const rows = shown.map((file, index) => createElement('li', { key: file.path + '-' + index }, createElement('span', { className: badgeClass(file.status) }, file.status), createElement('code', { title: file.path }, file.path)));
    const more = Math.max(0, git.counts.total - shown.length);
    if (more > 0) {
        rows.push(createElement('li', { key: 'more', className: 'change-more' }, TEXT.moreFilesPrefix + more + TEXT.moreFilesSuffix));
    }
    return createElement('ul', { className: 'change-list', 'aria-label': TEXT.changesAria }, ...rows);
}
function lastUpdatedText(snapshot, offline, config) {
    if (!hasRetainedData(snapshot, offline, config) || snapshot === null)
        return '—';
    return formatClockTime(snapshot.sampledAt, true);
}
function changeStatsText(counts) {
    return ('修改 ' +
        counts.modified +
        ' · 新增 ' +
        counts.added +
        ' · 删除 ' +
        counts.deleted +
        ' · 未跟踪 ' +
        counts.untracked +
        ' · 暂存 ' +
        counts.staged +
        ' · 未暂存 ' +
        counts.unstaged);
}
function gitStateContent(snapshot, lastUpdated) {
    const stateText = snapshot.gitState === 'ok' ? TEXT.gitUnavailable : gitStateText(snapshot.gitState);
    return [
        renderDetails([
            [TEXT.state, stateText],
            [TEXT.lastUpdated, lastUpdated],
        ]),
    ];
}
function gitHeaderRows(git) {
    const branch = git.branch !== null ? git.branch : git.detached ? TEXT.detached : 'git';
    const repo = git.repo !== '' ? git.repo : basenameOf(git.root);
    const rows = [
        [TEXT.repo, repo === '' ? '—' : repo],
        [TEXT.branch, branch + ' · 领先 ' + git.ahead + ' / 落后 ' + git.behind],
    ];
    if (git.upstream !== null && git.upstream !== '')
        rows.push([TEXT.upstream, git.upstream]);
    return rows;
}
function gitContent(snapshot, lastUpdated, now) {
    const git = snapshot.git;
    if (snapshot.gitState !== 'ok' || git === null)
        return gitStateContent(snapshot, lastUpdated);
    const rows = gitHeaderRows(git);
    rows.push([TEXT.changeStats, changeStatsText(git.counts)]);
    rows.push([TEXT.lastCommit, formatLastCommit(git.lastCommit, now)]);
    rows.push([TEXT.lastUpdated, lastUpdated]);
    const nodes = [renderDetails(rows)];
    if (git.files.length > 0 || git.counts.total > 0)
        nodes.push(renderChangeList(git));
    return nodes;
}
function sparklinePoints(history) {
    const count = history.length;
    if (count === 0)
        return '';
    return history
        .map((value, index) => {
        const x = count === 1 ? 48 : (index / (count - 1)) * 96;
        const y = 22 - (Math.max(0, Math.min(100, value)) / 100) * 20;
        return x.toFixed(1) + ',' + y.toFixed(1);
    })
        .join(' ');
}
function renderSparkline(history) {
    if (history.length === 0)
        return '—';
    return createElement('span', { className: 'sparkline' }, createElement('svg', {
        viewBox: '0 0 96 24',
        width: '96',
        height: '24',
        preserveAspectRatio: 'none',
        'aria-hidden': 'true',
    }, createElement('polyline', {
        points: sparklinePoints(history),
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
    })));
}
function cpuPeakText(history) {
    if (history.length === 0)
        return '—';
    return Math.max(...history) + '%';
}
function cpuRows(snapshot, lastUpdated) {
    const system = snapshot.system;
    const cores = system.cpuCount > 0 ? system.cpuCount + ' 核' : '—';
    const model = system.cpuModel !== null && system.cpuModel !== '' ? system.cpuModel : '—';
    return [
        [TEXT.cpu, cpuValueText(snapshot)],
        [TEXT.cores, cores],
        [TEXT.cpuModel, model],
        [TEXT.platform, platformLabel(system.platform)],
        [TEXT.load, formatLoads(system)],
        [TEXT.trend, renderSparkline(system.cpuHistory)],
        [TEXT.peak, cpuPeakText(system.cpuHistory)],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function sessionStatRows(stats) {
    if (stats === null)
        return [];
    const rows = [[TEXT.turnsSteps, stats.turns + ' 轮 ' + stats.steps + ' 步']];
    if (stats.llmMs > 0)
        rows.push([TEXT.llmTime, formatStatDuration(stats.llmMs)]);
    if (stats.toolMs > 0)
        rows.push([TEXT.toolTime, formatStatDuration(stats.toolMs)]);
    if (stats.ttftSteps > 0)
        rows.push([TEXT.ttft, formatStatDuration(stats.ttftMs / stats.ttftSteps)]);
    if (stats.decodeMs > 0 && stats.decodeTokens > 0) {
        rows.push([TEXT.outputSpeed, formatSpeed(stats.decodeTokens, stats.decodeMs)]);
    }
    return rows;
}
function sessionRows(snapshot, now, lastUpdated, sessionStats) {
    const session = snapshot.session;
    const workspace = basenameOf(session.cwd);
    return [
        [TEXT.duration, formatDuration(Math.max(0, now - session.createdAt))],
        [TEXT.startedAt, formatStartTime(session.createdAt, now)],
        [TEXT.sessionId, session.id],
        [TEXT.workspace, workspace === '' ? '—' : workspace],
        ...sessionStatRows(sessionStats),
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function memoryRows(snapshot, lastUpdated) {
    const system = snapshot.system;
    const used = formatBytes(system.memUsedBytes) + ' · ' + system.memUsedPct + '%';
    const free = system.memFreeBytes === null ? '—' : formatBytes(system.memFreeBytes);
    return [
        [TEXT.used, used],
        [TEXT.free, free],
        [TEXT.total, formatBytes(system.memTotalBytes)],
        [TEXT.platform, platformLabel(system.platform)],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function clockRows(now, lastUpdated, snapshot) {
    const uptime = formatUptime(snapshot === null ? null : snapshot.system.uptimeSec);
    return [
        [TEXT.date, formatDate(now)],
        [TEXT.timeZone, formatTimeZone(now)],
        [TEXT.currentTime, formatClockTime(now, true)],
        [TEXT.uptime, uptime],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function diskRows(snapshot, lastUpdated) {
    const disk = snapshot.disk;
    if (disk === null) {
        return [
            [TEXT.state, '—'],
            [TEXT.lastUpdated, lastUpdated],
        ];
    }
    return [
        [TEXT.diskUsed, formatBytes(disk.usedBytes) + ' · ' + disk.usedPct + '%'],
        [TEXT.diskFree, formatBytes(disk.freeBytes)],
        [TEXT.diskTotal, formatBytes(disk.totalBytes)],
        [TEXT.diskMount, disk.mount === '' ? '—' : disk.mount],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function batteryRows(snapshot, lastUpdated) {
    const battery = snapshot.battery;
    if (battery === null) {
        return [
            [TEXT.state, '—'],
            [TEXT.lastUpdated, lastUpdated],
        ];
    }
    return [
        [TEXT.batteryLevel, battery.pct + '%'],
        [TEXT.batteryState, batteryStateText(battery.state)],
        [TEXT.batteryRemaining, batteryRemainingText(battery.remainingMin)],
        [TEXT.batterySource, battery.source === '' ? '—' : battery.source],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function networkRows(snapshot, lastUpdated) {
    const network = snapshot.network;
    if (network === null) {
        return [
            [TEXT.state, '—'],
            [TEXT.lastUpdated, lastUpdated],
        ];
    }
    return [
        [TEXT.netDown, formatRate(network.rxRateBps)],
        [TEXT.netUp, formatRate(network.txRateBps)],
        [TEXT.netRx, formatBytes(network.rxBytes)],
        [TEXT.netTx, formatBytes(network.txBytes)],
        [TEXT.netIface, network.iface === '' ? '—' : network.iface],
        [TEXT.lastUpdated, lastUpdated],
    ];
}
function connectionContent(data, lastUpdated) {
    const config = data.config;
    const statusText = connectionStatusText(data.offline, config.keepLastWhileOffline);
    const interval = Math.round(config.pollMs / 1000) + 's' + (data.offline ? TEXT.pausedSuffix : '');
    const statusNode = createElement('span', { className: 'status-inline' }, createElement('span', { className: data.offline ? 'dot warn' : 'dot ok' }), statusText);
    const latency = data.latencyMs === null ? '—' : data.latencyMs + ' ms';
    const lastError = data.lastError === '' ? '—' : data.lastError;
    return [
        renderDetails([
            [TEXT.state, statusNode],
            [TEXT.lastUpdated, lastUpdated],
            [TEXT.interval, interval],
            [TEXT.latency, latency],
            [TEXT.lastError, lastError],
            [TEXT.dataSource, TEXT.dataSourceLocal],
        ]),
    ];
}
function renderOfflineNote(snapshot, offline, keepLast) {
    if (!offline)
        return null;
    if (snapshot !== null && keepLast) {
        const when = formatClockTime(snapshot.sampledAt, false);
        return createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteRetainPrefix + when + TEXT.offlineNoteRetainSuffix);
    }
    if (!keepLast) {
        return createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoRetain);
    }
    return createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoData);
}
function dataContent(itemId, data, lastUpdated) {
    if (itemId === 'clock')
        return [renderDetails(clockRows(data.now, lastUpdated, data.snapshot))];
    if (data.snapshot === null)
        return [renderDetails([[TEXT.state, '—']])];
    if (itemId === 'git')
        return gitContent(data.snapshot, lastUpdated, data.now);
    if (itemId === 'cpu')
        return [renderDetails(cpuRows(data.snapshot, lastUpdated))];
    if (itemId === 'session') {
        return [renderDetails(sessionRows(data.snapshot, data.now, lastUpdated, data.sessionStats))];
    }
    if (itemId === 'memory')
        return [renderDetails(memoryRows(data.snapshot, lastUpdated))];
    if (itemId === 'disk')
        return [renderDetails(diskRows(data.snapshot, lastUpdated))];
    if (itemId === 'battery')
        return [renderDetails(batteryRows(data.snapshot, lastUpdated))];
    if (itemId === 'network')
        return [renderDetails(networkRows(data.snapshot, lastUpdated))];
    return [renderDetails([[TEXT.state, '—']])];
}
function renderPanelContent(itemId, data) {
    const keepLast = data.config.keepLastWhileOffline;
    if (itemId !== 'connection' && data.offline && !keepLast) {
        return [createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoRetain)];
    }
    const lastUpdated = lastUpdatedText(data.snapshot, data.offline, data.config);
    const nodes = itemId === 'connection' ? connectionContent(data, lastUpdated) : dataContent(itemId, data, lastUpdated);
    const note = renderOfflineNote(data.snapshot, data.offline, keepLast);
    if (note !== null)
        nodes.push(note);
    return nodes;
}

    "use strict";
const ITEM_TITLES = {
    git: TEXT.gitTitle,
    cpu: TEXT.cpuTitle,
    session: TEXT.sessionTitle,
    memory: TEXT.memoryTitle,
    clock: TEXT.clockTitle,
    connection: TEXT.connectionTitle,
    disk: TEXT.diskTitle,
    battery: TEXT.batteryTitle,
    network: TEXT.networkTitle,
};
function itemTitle(id) {
    return ITEM_TITLES[id];
}
function diskMainText(disk) {
    return disk === null ? '—' : disk.usedPct + '%';
}
function batteryMainText(battery) {
    return battery === null ? '—' : battery.pct + '%';
}
function networkMainText(net) {
    if (net === null || net.rxRateBps === null || net.txRateBps === null)
        return '—';
    return '↑ ' + formatRate(net.txRateBps) + ' · ↓ ' + formatRate(net.rxRateBps);
}
function snapshotMainText(itemId, snapshot, now) {
    if (itemId === 'git')
        return gitSummaryLabel(snapshot);
    if (itemId === 'cpu')
        return cpuValueText(snapshot);
    if (itemId === 'session')
        return formatDuration(Math.max(0, now - snapshot.session.createdAt));
    if (itemId === 'memory')
        return snapshot.system.memUsedPct + '%';
    if (itemId === 'disk')
        return diskMainText(snapshot.disk);
    if (itemId === 'battery')
        return batteryMainText(snapshot.battery);
    if (itemId === 'network')
        return networkMainText(snapshot.network);
    return '—';
}
function panelMainText(itemId, data) {
    if (itemId === 'connection')
        return connectionStatusText(data.offline, data.config.keepLastWhileOffline);
    if (itemId === 'clock')
        return formatClockTime(data.now, false);
    if (data.snapshot === null)
        return '—';
    return snapshotMainText(itemId, data.snapshot, data.now);
}
function panelTitleNode(itemId, data) {
    if (itemId === 'connection' && data.offline) {
        return createElement('span', { className: 'title-value is-warn' }, createElement('span', { className: 'dot warn' }), connectionStatusText(data.offline, data.config.keepLastWhileOffline));
    }
    return createElement('span', { className: 'title-value' }, panelMainText(itemId, data));
}
function StatPanel(props) {
    const itemId = props.itemId;
    const dialog = props.dialog;
    const title = itemTitle(itemId);
    const panel = createElement('div', {
        ref: dialog.panelRef,
        id: dialog.panelId,
        role: 'dialog',
        'aria-label': title + TEXT.detailSuffix,
        className: 'panel panel-card',
        'data-stat-key': itemId,
        style: { positionAnchor: dialog.anchorName },
    }, createElement('div', { className: 'panel-title' }, createElement('span', { className: 'title-label' }, statusIcon(itemId), createElement('span', null, title)), panelTitleNode(itemId, props)), createElement('div', { className: 'title-rule' }), ...renderPanelContent(itemId, props));
    return createPortal(createElement('div', { 'data-dsh-status-bar': 'panel' }, panel), document.body);
}

    "use strict";
const ITEM_META = [
    { id: 'git', name: TEXT.gitName, sub: TEXT.gitSub },
    { id: 'cpu', name: TEXT.cpuName, sub: TEXT.cpuSub },
    { id: 'session', name: TEXT.sessionName, sub: TEXT.sessionSub },
    { id: 'memory', name: TEXT.memoryName, sub: TEXT.memorySub },
    { id: 'clock', name: TEXT.clockName, sub: TEXT.clockSub },
    { id: 'connection', name: TEXT.connectionName, sub: TEXT.connectionSub },
    { id: 'disk', name: TEXT.diskName, sub: TEXT.diskSub },
    { id: 'battery', name: TEXT.batteryName, sub: TEXT.batterySub },
    { id: 'network', name: TEXT.networkName, sub: TEXT.networkSub },
];
function itemMetaOf(id) {
    const found = ITEM_META.find((entry) => entry.id === id);
    return found !== undefined ? found : { id, name: id, sub: '' };
}
function previewOf(id, runtime, now, config) {
    return pillReadout(id, runtime.snapshot, runtime.offline, config, now).full;
}
function moveConfigItem(items, id, delta) {
    const index = items.findIndex((item) => item.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= items.length)
        return null;
    const next = items.slice();
    const moved = next[index];
    next.splice(index, 1);
    next.splice(target, 0, moved);
    return next;
}
function renderItemRow(item, index, total, preview, handlers) {
    const meta = itemMetaOf(item.id);
    const upDisabled = index === 0;
    const downDisabled = index === total - 1;
    return createElement('li', {
        key: item.id,
        className: 'item-row',
        'data-item': item.id,
        'data-enabled': item.enabled ? 'true' : 'false',
    }, createElement('span', { className: 'item-icon' }, statusIcon(item.id)), createElement('span', { className: 'item-text' }, createElement('span', { className: 'item-name' }, meta.name), createElement('span', { className: 'item-sub' }, meta.sub)), createElement('span', { className: 'item-preview' }, preview), createElement('span', { className: 'item-order' }, createElement('button', {
        type: 'button',
        className: 'icon-btn',
        'data-move': 'up',
        'aria-label': '上移 ' + meta.name,
        disabled: upDisabled,
        onClick: () => handlers.onMove(item.id, -1),
    }, '↑'), createElement('button', {
        type: 'button',
        className: 'icon-btn',
        'data-move': 'down',
        'aria-label': '下移 ' + meta.name,
        disabled: downDisabled,
        onClick: () => handlers.onMove(item.id, 1),
    }, '↓')), createElement('button', {
        type: 'button',
        className: 'switch',
        role: 'switch',
        'aria-checked': item.enabled,
        'aria-label': '显示 ' + meta.name,
        onClick: () => handlers.onToggle(item.id),
    }));
}
function renderItemsCard(config, runtime, now, handlers) {
    const rows = config.items.map((item, index) => renderItemRow(item, index, config.items.length, previewOf(item.id, runtime, now, config), handlers));
    return createElement('div', { className: 'settings-card' }, createElement('div', { className: 'card-head' }, createElement('h4', null, TEXT.itemsHead), createElement('span', { className: 'card-hint' }, TEXT.itemsHint)), createElement('ul', { className: 'item-list' }, ...rows));
}

    "use strict";
function renderSettingsHead() {
    return createElement('div', { className: 'settings-head' }, createElement('div', { className: 'settings-title-row' }, createElement('div', null, createElement('h3', { className: 'settings-title' }, TEXT.title), createElement('p', { className: 'settings-sub' }, TEXT.settingsSub)), createElement('span', { className: 'settings-badge' }, TEXT.badge)));
}
function renderIntervalRow(pollMs, onPoll) {
    const buttons = POLL_OPTIONS.map((option) => createElement('button', {
        key: option,
        type: 'button',
        role: 'radio',
        'aria-checked': pollMs === option,
        'data-interval': option,
        onClick: () => onPoll(option),
    }, POLL_LABELS[option]));
    return createElement('div', { className: 'field-row' }, createElement('div', { className: 'field-text' }, createElement('div', { className: 'field-name' }, TEXT.intervalName), createElement('div', { className: 'field-sub' }, TEXT.intervalSub)), createElement('div', { className: 'segmented', role: 'radiogroup', 'aria-label': TEXT.intervalName }, ...buttons));
}
function renderModeRow(mode, onMode) {
    const options = [
        ['full', TEXT.modeFull],
        ['compact', TEXT.modeCompact],
    ];
    const buttons = options.map(([value, label]) => createElement('button', {
        key: value,
        type: 'button',
        role: 'radio',
        'aria-checked': mode === value,
        'data-mode': value,
        onClick: () => onMode(value),
    }, label));
    return createElement('div', { className: 'field-row' }, createElement('div', { className: 'field-text' }, createElement('div', { className: 'field-name' }, TEXT.modeName), createElement('div', { className: 'field-sub' }, TEXT.modeSub)), createElement('div', { className: 'segmented', role: 'radiogroup', 'aria-label': TEXT.modeName }, ...buttons));
}
function renderKeepRow(value, onKeep) {
    return createElement('div', { className: 'field-row' }, createElement('div', { className: 'field-text' }, createElement('div', { className: 'field-name' }, TEXT.keepName), createElement('div', { className: 'field-sub' }, TEXT.keepSub)), createElement('button', {
        type: 'button',
        className: 'switch',
        role: 'switch',
        'aria-checked': value,
        'aria-label': TEXT.keepName,
        onClick: () => onKeep(!value),
    }));
}
function renderBehaviorCard(config, handlers) {
    return createElement('div', { className: 'settings-card' }, renderIntervalRow(config.pollMs, handlers.onPoll), renderModeRow(config.mode, handlers.onMode), renderKeepRow(config.keepLastWhileOffline, handlers.onKeep));
}
function renderSettingsFoot(state, onReset) {
    let text = TEXT.saveSaved;
    let dotClass = 'dot ok';
    let stateClass = 'save-state is-bump';
    if (state.saving) {
        text = TEXT.saving;
        dotClass = 'dot';
        stateClass = 'save-state';
    }
    else if (state.saveState === 'error') {
        text = TEXT.saveFailed;
        dotClass = 'dot warn';
        stateClass = 'save-state is-error';
    }
    else if (state.loadError !== '' && !state.loaded) {
        text = TEXT.loadFailed;
        dotClass = 'dot warn';
        stateClass = 'save-state is-error';
    }
    return createElement('div', { className: 'settings-foot' }, createElement('div', {
        className: stateClass,
        role: 'status',
        'aria-live': 'polite',
        title: state.saveError || state.loadError || text,
    }, createElement('span', { className: dotClass }), createElement('span', null, text)), createElement('button', { type: 'button', className: 'ghost-btn', onClick: onReset }, TEXT.reset));
}
function StatusBarSettings() {
    const configState = useConfigState();
    const runtime = useRuntimeState();
    const config = configState.config;
    const now = useNow(isEnabled(config, 'clock'), runtime.receivedAt);
    const itemHandlers = {
        onToggle: (id) => {
            const items = config.items.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item));
            commitConfig({ ...config, items });
        },
        onMove: (id, delta) => {
            const items = moveConfigItem(config.items, id, delta);
            if (items !== null)
                commitConfig({ ...config, items });
        },
    };
    const behaviorHandlers = {
        onPoll: (pollMs) => {
            if (pollMs !== config.pollMs)
                commitConfig({ ...config, pollMs });
        },
        onMode: (mode) => {
            if (mode !== config.mode)
                commitConfig({ ...config, mode });
        },
        onKeep: (value) => {
            if (value !== config.keepLastWhileOffline)
                commitConfig({ ...config, keepLastWhileOffline: value });
        },
    };
    return createElement('div', { 'data-dsh-status-bar': 'settings' }, createElement('div', { className: 'settings-frame' }, renderSettingsHead(), createElement('div', { className: 'settings-scroll' }, renderItemsCard(config, runtime, now, itemHandlers), renderBehaviorCard(config, behaviorHandlers), renderSettingsFoot(configState, resetConfigToDefault))));
}

    "use strict";
function useNow(active, tickKey) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        setNow(Date.now());
    }, [tickKey]);
    useEffect(() => {
        if (!active)
            return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [active]);
    return now;
}
function useNarrowViewport() {
    const read = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(max-width: 390px)').matches
        : false;
    const [narrow, setNarrow] = useState(read);
    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
            return;
        const query = window.matchMedia('(max-width: 390px)');
        const onChange = () => setNarrow(query.matches);
        if (typeof query.addEventListener === 'function') {
            query.addEventListener('change', onChange);
            return () => query.removeEventListener('change', onChange);
        }
        if (typeof query.addListener === 'function') {
            query.addListener(onChange);
            return () => query.removeListener(onChange);
        }
        return;
    }, []);
    return narrow;
}
function resolveLayoutContainer(el) {
    const dock = typeof el.closest === 'function' ? el.closest('[data-composer-dock]') : null;
    if (dock !== null && dock.parentElement !== null && dock.parentElement.getBoundingClientRect().width > 0) {
        return dock.parentElement;
    }
    let current = dock !== null ? dock.parentElement : el.parentElement;
    while (current !== null) {
        if (current.getBoundingClientRect().width > 0)
            return current;
        current = current.parentElement;
    }
    return dock;
}
function useContainerWidth(ref, active) {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        const target = el !== null && el !== undefined ? resolveLayoutContainer(el) : null;
        if (target === null)
            return;
        const update = () => setWidth(target.getBoundingClientRect().width);
        update();
        if (typeof ResizeObserver === 'undefined')
            return;
        const observer = new ResizeObserver(update);
        observer.observe(target);
        return () => observer.disconnect();
    }, [ref, active]);
    return width;
}
function effectiveMode(config, narrow, containerWidth, pillCount) {
    if (narrow)
        return 'icon';
    if (containerWidth > 0 && containerWidth < 420)
        return 'icon';
    if (config.mode === 'compact')
        return 'compact';
    if (containerWidth > 0) {
        const threshold = 700 + Math.max(0, pillCount - 3) * 70;
        if (containerWidth < threshold)
            return 'compact';
    }
    return config.mode;
}
function buildDockEntries(config, snapshot, offline) {
    const entries = [];
    const hideData = offline && !config.keepLastWhileOffline;
    for (const item of config.items) {
        if (!item.enabled)
            continue;
        if (item.id === 'connection') {
            entries.push({ id: 'connection', temporary: false });
            continue;
        }
        if (hideData)
            continue;
        if (item.id === 'clock' || snapshot !== null)
            entries.push({ id: item.id, temporary: false });
    }
    if (offline && !isEnabled(config, 'connection'))
        entries.push({ id: 'connection', temporary: true });
    return entries;
}
function readSessionStats(useProjection) {
    if (typeof useProjection !== 'function')
        return null;
    try {
        return normalizeSessionStats(useProjection('sessionStats'));
    }
    catch {
        return null;
    }
}
function StatPill(props) {
    const dialog = useDialog();
    const texts = pillReadout(props.itemId, props.snapshot, props.offline, props.config, props.now);
    const offlineConnection = props.itemId === 'connection' && props.offline;
    const className = offlineConnection ? 'pill stat-pill is-offline' : 'pill stat-pill';
    const attrs = {
        type: 'button',
        className,
        'data-dsh-status-bar': 'pill',
        'data-item': props.itemId,
        'data-mode': props.mode,
        'aria-label': itemTitle(props.itemId) + ': ' + texts.full,
        title: texts.full,
        'aria-haspopup': 'dialog',
        'aria-expanded': dialog.open,
        'aria-controls': dialog.panelId,
        onClick: () => dialog.setOpen(!dialog.open),
    };
    if (props.temporary)
        attrs['data-role'] = 'offline-temp-pill';
    return createElement('span', {
        ref: dialog.rootRef,
        'data-dsh-status-bar': 'pill-anchor',
        className: 'anchor',
        style: { anchorName: dialog.anchorName },
    }, createElement('button', attrs, statusIcon(props.itemId), createElement('span', { className: 'seg' }, createElement('span', { className: 'seg-full' }, texts.full), createElement('span', { className: 'seg-compact' }, texts.compact))), dialog.open ? createElement(StatPanel, { ...props, dialog }) : null);
}
function StatusBarDock(props) {
    const sessionId = props.sessionId ?? '';
    const runtime = props.runtime;
    const configState = useConfigState();
    const config = configState.config;
    const snapshotState = useSnapshot(sessionId, config.pollMs, runtime);
    const now = useNow(isEnabled(config, 'clock'), snapshotState.receivedAt);
    const narrow = useNarrowViewport();
    const sessionStats = readSessionStats(props.useProjection);
    const entries = buildDockEntries(config, snapshotState.snapshot, snapshotState.offline);
    const dockRef = useRef(null);
    const containerWidth = useContainerWidth(dockRef, entries.length > 0);
    if (sessionId === '' || entries.length === 0)
        return null;
    const mode = effectiveMode(config, narrow, containerWidth, entries.length);
    const data = {
        snapshot: snapshotState.snapshot,
        offline: snapshotState.offline,
        config,
        now,
        sessionStats,
        latencyMs: snapshotState.latencyMs,
        lastError: snapshotState.error,
    };
    const pills = entries.map((entry) => createElement(StatPill, {
        ...data,
        key: (entry.temporary ? 'temp-' : '') + entry.id,
        itemId: entry.id,
        temporary: entry.temporary,
        mode,
    }));
    return createElement('span', { ref: dockRef, 'data-dsh-status-bar': 'pills', 'data-mode': mode, className: 'stat-pills' }, ...pills);
}

    "use strict";
function injectStyles() {
    if (typeof document === 'undefined' || document === null || typeof document.head === 'undefined')
        return () => { };
    const style = document.createElement('style');
    style.setAttribute('data-dsh-my-status-bar', 'styles');
    style.textContent = STYLES;
    document.head.appendChild(style);
    return () => {
        if (style.parentNode)
            style.parentNode.removeChild(style);
    };
}
function readConnection(ctx) {
    const raw = ctx.get('connection', false);
    return raw !== null && typeof raw === 'object' ? raw : null;
}
function attachSlots(ctx, runtime) {
    const mount = (scope) => {
        const slots = scope.get('slots', false);
        if (slots === undefined)
            return;
        const DockView = (props) => createElement(StatusBarDock, { sessionId: props.sessionId, runtime, useProjection: props.useProjection });
        scope.effect(() => slots.inject('conversation.composer.dock', () => slots.register({ name: 'conversation.composer.dock', id: 'my-status-bar', order: 2 }, DockView)), 'dsh-my-status-bar: dock registration');
        scope.effect(() => slots.inject('settings.section', () => slots.register({ name: 'settings.section', id: 'my-status-bar', order: 93, label: () => TEXT.title }, StatusBarSettings)), 'dsh-my-status-bar: settings section');
    };
    if (typeof ctx.inject === 'function')
        ctx.inject(['slots'], mount);
    else
        mount(ctx);
}
exports.apply = function apply(ctx) {
    ctx.effect(() => injectStyles(), 'dsh-my-status-bar: styles');
    const resetListeners = [];
    const subscribeReset = (listener) => {
        resetListeners.push(listener);
        return () => {
            const index = resetListeners.indexOf(listener);
            if (index >= 0)
                resetListeners.splice(index, 1);
        };
    };
    ctx.effect(() => {
        if (typeof ctx.on !== 'function')
            return () => { };
        const dispose = ctx.on('connection/reset', () => {
            for (const listener of resetListeners.slice()) {
                try {
                    listener();
                }
                catch {
                }
            }
        });
        return () => {
            if (typeof dispose === 'function')
                dispose();
            resetListeners.length = 0;
        };
    }, 'dsh-my-status-bar: connection reset');
    attachSlots(ctx, {
        connection: readConnection(ctx),
        subscribeReset,
    });
};


    return module.exports
  },
})
