// ── styles-pill：独立胶囊（复用 v2 原型 .pill / .stat-pill / .seg / .dot 规则）──
const STYLE_PILL: string = `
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
  min-width: 84px;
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
`
