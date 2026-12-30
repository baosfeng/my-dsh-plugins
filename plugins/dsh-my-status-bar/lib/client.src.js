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

    __PART_I18N__
    __PART_ICONS__
    __PART_STYLE_PILL__
    __PART_STYLE_PANEL__
    __PART_STYLE_SETTINGS__
    __PART_STYLES__
    __PART_FORMAT__
    __PART_STORE__
    __PART_API__
    __PART_DIALOG__
    __PART_SNAPSHOT__
    __PART_PANEL_GROUPS__
    __PART_PANEL__
    __PART_SETTINGS_ITEMS__
    __PART_SETTINGS__
    __PART_PILL__
    __PART_APPLY__

    return module.exports
  },
})
