// ── styles-settings：设置页 + 响应式（原型 .settings-* 规则）─────────────
const STYLE_SETTINGS: string = `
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
`
