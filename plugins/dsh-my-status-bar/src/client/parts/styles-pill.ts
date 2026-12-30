// ── styles-pill：胶囊 / 分段读数（复用原型 .pill / .seg / .separator / .dot 规则）──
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
`
