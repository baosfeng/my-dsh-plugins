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
    panelAria: '状态栏详情',
    customize: '自定义显示…',
    settingsSub: '在会话输入框下方的 composer dock 显示环境与系统读数。改动即时生效并自动保存。',
    badge: '插件',
    itemsHead: '显示项目',
    itemsHint: '用 ↑ ↓ 调整顺序；关闭后不在胶囊与弹层中显示',
    intervalName: '刷新间隔',
    intervalSub: '页面可见时按此间隔刷新，切换标签页时暂停',
    modeName: '显示模式',
    modeSub: '紧凑模式只保留图标与关键数字，适用于窄屏或空间不足',
    keepName: '离线时保留最后数据',
    keepSub: '断连期间在胶囊标注「离线 / 重连中」，恢复后自动刷新',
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
    connectionSub: '与宿主的连接：在线 / 离线',
    groupGit: 'Git',
    groupSystem: '系统',
    groupSession: '会话',
    groupTime: '时间',
    groupConnection: '连接与刷新',
    repo: '仓库',
    branch: '分支',
    changeStats: '变更统计',
    changesAria: '变更文件',
    cpu: 'CPU',
    memory: '内存',
    platform: '平台',
    duration: '会话时长',
    startedAt: '开始时间',
    sessionId: '会话 ID',
    workspace: '工作区',
    currentTime: '当前时间',
    state: '状态',
    lastUpdated: '最后更新',
    interval: '刷新间隔',
    online: '在线',
    offlineReconnecting: '离线 · 重连中',
    offlineNoRetain: '离线 · 未保留数据',
    offlineNoteRetainPrefix: '离线中，显示的是 ',
    offlineNoteRetainSuffix: ' 的最后数据；连接恢复后自动刷新。',
    offlineNoteNoRetain: '离线中，未保留最后数据；连接恢复后自动刷新。',
    offlineNoteNoData: '等待连接恢复后刷新数据。',
    noCwd: '无工作目录',
    notRepo: '非 Git 仓库',
    gitUnavailable: 'Git 不可用',
    detached: 'detached',
    pausedSuffix: '（暂停中）',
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
function statusBarIcon() {
    return iconFrame(createElement('rect', { x: 2, y: 3, width: 12, height: 10, rx: 2 }), createElement('path', { d: 'M5 7h6M5 10h4' }));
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
    return connectionIcon();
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
[data-dsh-status-bar] .anchor {
  display: inline-flex;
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
[data-dsh-status-bar] .pill .label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
[data-dsh-status-bar] .separator {
  color: var(--dsw-alias-label-secondary, #61666b);
  opacity: 0.55;
}
[data-dsh-status-bar] .seg {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
[data-dsh-status-bar] .seg-compact {
  display: none;
}
[data-dsh-status-bar] .seg-offline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dsh-sb-warn-text);
  font-weight: 500;
}
[data-dsh-status-bar] .plugin-pill[data-mode="compact"] .seg-full,
[data-dsh-status-bar] .plugin-pill[data-mode="compact"] .separator {
  display: none;
}
[data-dsh-status-bar] .plugin-pill[data-mode="compact"] .seg-compact {
  display: inline;
}
[data-dsh-status-bar] .plugin-pill[data-mode="compact"] {
  gap: 8px;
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
[data-dsh-status-bar] .group {
  margin-top: 12px;
}
[data-dsh-status-bar] .group:first-child {
  margin-top: 0;
}
[data-dsh-status-bar] .group-title {
  margin: 0 0 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--dsw-alias-label-secondary, #61666b);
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
[data-dsh-status-bar] .offline-note {
  margin: 8px 0 0;
  padding: 6px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsh-sb-warn-bg);
  color: var(--dsh-sb-warn-text);
  font-size: 12px;
  line-height: 18px;
}
[data-dsh-status-bar] .panel-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, #0000001a);
}
[data-dsh-status-bar] .ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-border-l2, #0000001a);
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #0f1115);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
[data-dsh-status-bar] .ghost-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, #2631480f);
}
[data-dsh-status-bar] .ghost-btn:focus-visible {
  outline: none;
  box-shadow: var(--dsh-sb-focus-ring);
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
function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 GB';
    const gb = bytes / 1073741824;
    if (gb >= 1)
        return gb.toFixed(1) + ' GB';
    return Math.round(bytes / 1048576) + ' MB';
}
function formatLoad(value) {
    return Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '—';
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
function errorText(error) {
    if (error instanceof Error && error.message !== '')
        return error.message;
    if (typeof error === 'string' && error !== '')
        return error;
    return '未知错误';
}

    "use strict";
const ITEM_IDS = ['git', 'cpu', 'session', 'memory', 'clock', 'connection'];
const POLL_OPTIONS = [2000, 5000, 10000, 30000];
const POLL_LABELS = { 2000: '2s', 5000: '5s', 10000: '10s', 30000: '30s' };
const DEFAULT_ENABLED = {
    git: true,
    cpu: true,
    session: true,
    memory: false,
    clock: false,
    connection: false,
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
function normalizeGit(raw) {
    if (!isObjectRecord(raw))
        return null;
    return {
        root: asString(raw.root, ''),
        repo: asString(raw.repo, ''),
        branch: typeof raw.branch === 'string' ? raw.branch : null,
        detached: raw.detached === true,
        ahead: asNumber(raw.ahead, 0),
        behind: asNumber(raw.behind, 0),
        counts: normalizeCounts(raw.counts),
        files: normalizeGitFiles(raw.files),
    };
}
function normalizeSystem(raw) {
    const src = isObjectRecord(raw) ? raw : {};
    return {
        cpuPct: asNullableNumber(src.cpuPct),
        cpuCount: asNumber(src.cpuCount, 0),
        load1: asNullableNumber(src.load1),
        memUsedPct: asNumber(src.memUsedPct, 0),
        memUsedBytes: asNumber(src.memUsedBytes, 0),
        memTotalBytes: asNumber(src.memTotalBytes, 0),
        platform: asString(src.platform, ''),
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
function normalizeSnapshot(raw) {
    if (!isObjectRecord(raw))
        throw new Error('状态栏数据格式异常');
    return {
        sampledAt: asNumber(raw.sampledAt, Date.now()),
        session: normalizeSession(raw.session),
        system: normalizeSystem(raw.system),
        git: normalizeGit(raw.git),
        gitState: normalizeGitState(raw.gitState),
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
            this.addWindow('offline', () => this.markOffline());
            this.addWindow('focus', () => this.trigger());
            this.addWindow('pageshow', () => this.trigger());
        }
        if (typeof document !== 'undefined') {
            const handler = () => this.onVisibility();
            document.addEventListener('visibilitychange', handler);
            this.cleanups.push(() => document.removeEventListener('visibilitychange', handler));
        }
        const disconnected = this.runtime.connection?.state?.getSnapshot?.() === 'disconnected' ||
            (typeof navigator !== 'undefined' && navigator.onLine === false);
        if (disconnected)
            this.markOffline();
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
        const offState = connection.state?.subscribe?.(() => {
            const current = connection.state?.getSnapshot?.();
            if (current === 'disconnected')
                this.markOffline();
            else if (current === 'connected')
                this.trigger();
        });
        if (typeof offState === 'function')
            this.cleanups.push(offState);
        const offGeneration = connection.generation?.subscribe?.(() => {
            if (connection.state?.getSnapshot?.() !== 'disconnected')
                this.trigger();
        });
        if (typeof offGeneration === 'function')
            this.cleanups.push(offGeneration);
    }
    markOffline() {
        this.offlineFlag = true;
        if (!this.disposed)
            this.handlers.onOffline();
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
        try {
            const snapshot = await apiFetchSnapshot(this.sessionId, ac.signal);
            if (this.isStale(mySeq))
                return;
            this.lastSuccessAt = Date.now();
            this.offlineFlag = false;
            this.handlers.onSnapshot(snapshot, this.lastSuccessAt);
        }
        catch (error) {
            if (this.isStale(mySeq))
                return;
            this.offlineFlag = true;
            this.handlers.onFailure(errorText(error));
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
    const connection = runtime.connection;
    const initialOffline = (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        connection?.state?.getSnapshot?.() === 'disconnected';
    const [state, setState] = useState(() => ({
        snapshot: null,
        offline: initialOffline,
        receivedAt: 0,
        loading: true,
        error: '',
    }));
    useEffect(() => {
        if (sessionId === '')
            return;
        const poller = new SnapshotPoller(sessionId, pollMs, runtime, {
            onSnapshot: (snapshot, receivedAt) => setState({ snapshot, offline: false, receivedAt, loading: false, error: '' }),
            onFailure: (message) => setState((prev) => ({ ...prev, offline: true, loading: false, error: message })),
            onOffline: () => setState((prev) => (prev.offline ? prev : { ...prev, offline: true, loading: false })),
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
function renderGroup(title, nodes) {
    return createElement('div', { className: 'group' }, createElement('div', { className: 'group-title' }, title), ...nodes);
}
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
function renderChangeList(files) {
    const rows = files
        .slice(0, 5)
        .map((file, index) => createElement('li', { key: file.path + '-' + index }, createElement('span', { className: badgeClass(file.status) }, file.status), createElement('code', { title: file.path }, file.path)));
    return createElement('ul', { className: 'change-list', 'aria-label': TEXT.changesAria }, ...rows);
}
function renderGitGroup(snapshot) {
    const git = snapshot.git;
    if (snapshot.gitState !== 'ok' || git === null) {
        return renderGroup(TEXT.groupGit, [renderDetails([[TEXT.state, gitStateText(snapshot.gitState)]])]);
    }
    const branch = git.branch !== null ? git.branch : git.detached ? TEXT.detached : 'git';
    const repo = git.repo !== '' ? git.repo : basenameOf(git.root);
    const counts = git.counts;
    const rows = [
        [TEXT.repo, repo === '' ? '—' : repo],
        [TEXT.branch, branch + ' · 领先 ' + git.ahead + ' / 落后 ' + git.behind],
        [
            TEXT.changeStats,
            '修改 ' +
                counts.modified +
                ' · 新增 ' +
                counts.added +
                ' · 删除 ' +
                counts.deleted +
                ' · 未跟踪 ' +
                counts.untracked,
        ],
    ];
    const nodes = [renderDetails(rows)];
    if (git.files.length > 0)
        nodes.push(renderChangeList(git.files));
    return renderGroup(TEXT.groupGit, nodes);
}
function renderSystemGroup(snapshot, config) {
    const system = snapshot.system;
    const rows = [];
    if (isEnabled(config, 'cpu'))
        rows.push([TEXT.cpu, cpuValueText(snapshot)]);
    if (isEnabled(config, 'memory')) {
        rows.push([TEXT.memory, formatBytes(system.memUsedBytes) + ' · ' + system.memUsedPct + '%']);
    }
    const load = system.load1 === null ? '' : ' · 负载 ' + formatLoad(system.load1);
    rows.push([TEXT.platform, platformLabel(system.platform) + load]);
    return renderGroup(TEXT.groupSystem, [renderDetails(rows)]);
}
function renderSessionGroup(snapshot, config, now) {
    const rows = [];
    const showSession = isEnabled(config, 'session');
    if (showSession) {
        const session = snapshot.session;
        rows.push([TEXT.duration, formatDuration(Math.max(0, now - session.createdAt))]);
        rows.push([TEXT.startedAt, formatStartTime(session.createdAt, now)]);
        rows.push([TEXT.sessionId, session.id]);
        const workspace = basenameOf(session.cwd);
        rows.push([TEXT.workspace, workspace === '' ? '—' : workspace]);
    }
    if (isEnabled(config, 'clock'))
        rows.push([TEXT.currentTime, formatClockTime(now, true)]);
    return renderGroup(showSession ? TEXT.groupSession : TEXT.groupTime, [renderDetails(rows)]);
}
function connectionStatusText(offline, keepLast) {
    if (!offline)
        return TEXT.online;
    return keepLast ? TEXT.offlineReconnecting : TEXT.offlineNoRetain;
}
function hasRetainedData(snapshot, offline, config) {
    return snapshot !== null && (!offline || config.keepLastWhileOffline);
}
function renderConnectionGroup(snapshot, offline, config, note) {
    const statusText = connectionStatusText(offline, config.keepLastWhileOffline);
    const hasData = hasRetainedData(snapshot, offline, config);
    const lastUpdated = hasData && snapshot !== null ? formatClockTime(snapshot.sampledAt, true) : '—';
    const interval = Math.round(config.pollMs / 1000) + 's' + (offline ? TEXT.pausedSuffix : '');
    const statusNode = createElement('span', { className: 'status-inline' }, createElement('span', { className: offline ? 'dot warn' : 'dot ok' }), statusText);
    const nodes = [
        renderDetails([
            [TEXT.state, statusNode],
            [TEXT.lastUpdated, lastUpdated],
            [TEXT.interval, interval],
        ]),
    ];
    if (note !== null && note !== undefined)
        nodes.push(note);
    return renderGroup(TEXT.groupConnection, nodes);
}

    "use strict";
function mainReadout(snapshot, config, now) {
    if (snapshot === null)
        return TEXT.title;
    if (isEnabled(config, 'git'))
        return gitSummaryLabel(snapshot);
    if (isEnabled(config, 'cpu'))
        return TEXT.cpu + ' ' + cpuValueText(snapshot);
    if (isEnabled(config, 'memory'))
        return TEXT.memory + ' ' + snapshot.system.memUsedPct + '%';
    if (isEnabled(config, 'session')) {
        return formatDuration(Math.max(0, now - snapshot.session.createdAt));
    }
    if (isEnabled(config, 'clock'))
        return formatClockTime(now, false);
    return TEXT.title;
}
function renderOfflineNote(snapshot, offline, keepLast) {
    if (!offline)
        return null;
    if (snapshot !== null && keepLast) {
        const when = formatClockTime(snapshot.sampledAt, false);
        return createElement('p', { className: 'offline-note' }, TEXT.offlineNoteRetainPrefix + when + TEXT.offlineNoteRetainSuffix);
    }
    if (!keepLast)
        return createElement('p', { className: 'offline-note' }, TEXT.offlineNoteNoRetain);
    return createElement('p', { className: 'offline-note' }, TEXT.offlineNoteNoData);
}
function panelTitleNode(snapshot, offline, config, now) {
    if (!offline)
        return createElement('span', { className: 'title-value' }, mainReadout(snapshot, config, now));
    const label = config.keepLastWhileOffline ? TEXT.offlineReconnecting : TEXT.offlineNoRetain;
    return createElement('span', { className: 'title-value is-warn' }, createElement('span', { className: 'dot warn' }), label);
}
function systemGroupEnabled(config) {
    return isEnabled(config, 'cpu') || isEnabled(config, 'memory');
}
function sessionGroupEnabled(config) {
    return isEnabled(config, 'session') || isEnabled(config, 'clock');
}
function panelGroups(snapshot, offline, config, now) {
    const groups = [];
    if (!hasRetainedData(snapshot, offline, config) || snapshot === null)
        return groups;
    if (isEnabled(config, 'git'))
        groups.push(renderGitGroup(snapshot));
    if (systemGroupEnabled(config))
        groups.push(renderSystemGroup(snapshot, config));
    if (sessionGroupEnabled(config))
        groups.push(renderSessionGroup(snapshot, config, now));
    return groups;
}
function panelFoot(onCustomize) {
    if (onCustomize === null)
        return null;
    return createElement('div', { className: 'panel-foot' }, createElement('button', { className: 'ghost-btn', type: 'button', onClick: onCustomize }, TEXT.customize));
}
function StatusBarPanel(props) {
    const { snapshot, offline, config, now, panelRef, panelId, anchorName, onCustomize } = props;
    const keepLast = config.keepLastWhileOffline;
    const groups = panelGroups(snapshot, offline, config, now);
    const note = renderOfflineNote(snapshot, offline, keepLast);
    groups.push(renderConnectionGroup(snapshot, offline, config, note));
    const panel = createElement('div', {
        ref: panelRef,
        id: panelId,
        role: 'dialog',
        'aria-label': TEXT.panelAria,
        className: 'panel',
        style: { positionAnchor: anchorName },
    }, createElement('div', { className: 'panel-title' }, createElement('span', { className: 'title-label' }, statusBarIcon(), createElement('span', null, TEXT.title)), panelTitleNode(snapshot, offline, config, now)), createElement('div', { className: 'title-rule' }), ...groups, panelFoot(onCustomize));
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
];
function itemMetaOf(id) {
    const found = ITEM_META.find((entry) => entry.id === id);
    return found !== undefined ? found : { id, name: id, sub: '' };
}
function previewOf(id, runtime, now) {
    const snapshot = runtime.snapshot;
    if (id === 'clock')
        return formatClockTime(now, false);
    if (id === 'connection') {
        if (runtime.offline)
            return TEXT.offlineReconnecting;
        return snapshot !== null ? TEXT.online : '—';
    }
    if (snapshot === null)
        return '—';
    if (id === 'git')
        return gitSummaryLabel(snapshot);
    if (id === 'cpu')
        return TEXT.cpu + ' ' + cpuValueText(snapshot);
    if (id === 'session')
        return formatDuration(Math.max(0, now - snapshot.session.createdAt));
    return TEXT.memory + ' ' + snapshot.system.memUsedPct + '%';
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
    const rows = config.items.map((item, index) => renderItemRow(item, index, config.items.length, previewOf(item.id, runtime, now), handlers));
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
function useContainerWidth(ref, active) {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        const parent = el !== null && el !== undefined ? el.parentElement : null;
        if (parent === null || typeof ResizeObserver === 'undefined')
            return;
        const update = () => setWidth(parent.getBoundingClientRect().width);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(parent);
        return () => observer.disconnect();
    }, [ref, active]);
    return width;
}
function segmentTexts(id, snapshot, offline, now) {
    if (id === 'git') {
        const compact = snapshot.gitState === 'ok' && snapshot.git !== null ? String(snapshot.git.counts.total) : '—';
        return { full: gitSummaryLabel(snapshot), compact };
    }
    if (id === 'cpu') {
        const value = cpuValueText(snapshot);
        return { full: TEXT.cpu + ' ' + value, compact: value };
    }
    if (id === 'session') {
        const value = formatDuration(Math.max(0, now - snapshot.session.createdAt));
        return { full: value, compact: value };
    }
    if (id === 'memory') {
        const value = snapshot.system.memUsedPct + '%';
        return { full: TEXT.memory + ' ' + value, compact: value };
    }
    if (id === 'clock') {
        const value = formatClockTime(now, false);
        return { full: value, compact: value };
    }
    const value = offline ? TEXT.offlineReconnecting : TEXT.online;
    return { full: value, compact: value };
}
function appendDataSegments(nodes, config, snapshot, offline, now) {
    for (const item of config.items) {
        if (!item.enabled)
            continue;
        if (item.id === 'connection' && offline)
            continue;
        const texts = segmentTexts(item.id, snapshot, offline, now);
        if (nodes.length > 0) {
            nodes.push(createElement('span', { key: 'sep-' + item.id, className: 'separator', 'aria-hidden': 'true' }, '·'));
        }
        nodes.push(createElement('span', { key: 'seg-' + item.id, className: 'seg' }, statusIcon(item.id), createElement('span', { className: 'seg-full' }, texts.full), createElement('span', { className: 'seg-compact' }, texts.compact)));
    }
}
function appendOfflineSegment(nodes, config) {
    if (nodes.length > 0) {
        nodes.push(createElement('span', { key: 'sep-offline', className: 'separator', 'aria-hidden': 'true' }, '·'));
    }
    const label = config.keepLastWhileOffline ? TEXT.offlineReconnecting : TEXT.offlineNoRetain;
    nodes.push(createElement('span', { key: 'offline', className: 'seg-offline' }, createElement('span', { className: 'dot warn' }), label));
}
function renderPillSegments(config, snapshot, offline, now) {
    const nodes = [];
    if (snapshot !== null && hasRetainedData(snapshot, offline, config)) {
        appendDataSegments(nodes, config, snapshot, offline, now);
    }
    if (offline)
        appendOfflineSegment(nodes, config);
    return nodes;
}
function effectiveMode(config, narrow, containerWidth) {
    if (config.mode === 'compact' || narrow)
        return 'compact';
    return containerWidth > 0 && containerWidth < 420 ? 'compact' : 'full';
}
function buildCustomize(dialogs, runtime) {
    if (!runtime.canOpenSettings())
        return null;
    return () => {
        dialogs.setOpen(false);
        runtime.openSettings();
    };
}
function StatusBarDock(props) {
    const sessionId = props.sessionId ?? '';
    const runtime = props.runtime;
    const configState = useConfigState();
    const config = configState.config;
    const snapshotState = useSnapshot(sessionId, config.pollMs, runtime);
    const now = useNow(isEnabled(config, 'clock'), snapshotState.receivedAt);
    const dialogs = useDialog();
    const narrow = useNarrowViewport();
    const hasContent = snapshotState.snapshot !== null || snapshotState.offline;
    const containerWidth = useContainerWidth(dialogs.rootRef, hasContent);
    const segments = renderPillSegments(config, snapshotState.snapshot, snapshotState.offline, now);
    if (sessionId === '' || segments.length === 0)
        return null;
    const mode = effectiveMode(config, narrow, containerWidth);
    const onCustomize = buildCustomize(dialogs, runtime);
    return createElement('span', {
        ref: dialogs.rootRef,
        'data-dsh-status-bar': 'pill',
        className: 'anchor',
        style: { anchorName: dialogs.anchorName },
    }, createElement('button', {
        type: 'button',
        className: 'pill plugin-pill',
        'data-mode': mode,
        'aria-haspopup': 'dialog',
        'aria-expanded': dialogs.open,
        'aria-controls': dialogs.panelId,
        onClick: () => dialogs.setOpen(!dialogs.open),
    }, ...segments), dialogs.open
        ? createElement(StatusBarPanel, {
            snapshot: snapshotState.snapshot,
            offline: snapshotState.offline,
            config,
            receivedAt: snapshotState.receivedAt,
            now,
            panelRef: dialogs.panelRef,
            panelId: dialogs.panelId,
            anchorName: dialogs.anchorName,
            onCustomize,
        })
        : null);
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
function readSettingsNavigation(ctx) {
    const raw = ctx.get('settingsNavigation', false);
    return raw !== null && typeof raw === 'object' ? raw : undefined;
}
function attachSlots(ctx, runtime) {
    const mount = (scope) => {
        const slots = scope.get('slots', false);
        if (slots === undefined)
            return;
        const DockView = (props) => createElement(StatusBarDock, { sessionId: props.sessionId, runtime });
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
    const openSettings = () => {
        const nav = readSettingsNavigation(ctx);
        if (nav === undefined || typeof nav.open !== 'function')
            return false;
        nav.open({ section: 'my-status-bar' });
        return true;
    };
    const canOpenSettings = () => {
        const nav = readSettingsNavigation(ctx);
        return nav !== undefined && typeof nav.open === 'function';
    };
    attachSlots(ctx, {
        connection: readConnection(ctx),
        subscribeReset,
        openSettings,
        canOpenSettings,
    });
};


    return module.exports
  },
})
