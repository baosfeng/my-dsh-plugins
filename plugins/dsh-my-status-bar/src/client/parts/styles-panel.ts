// ── styles-panel：弹层（宿主 stat-dialog 锚点数值）与设置页（原型 .settings-*）──
const STYLE_PANEL: string = `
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
`
