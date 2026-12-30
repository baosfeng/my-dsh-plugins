/**
 * Build: compile client TS parts (src/client/parts/*.ts →
 * lib/.client-build/parts/*.js), then splice the compiled pieces into the
 * __PART_*__ placeholders of lib/client.src.js and write lib/client.js — the
 * single __ModuleLoader__ bundle DSH actually serves.
 *
 * lib/client.js is the build artifact and MUST be committed (CI runs
 * node --check + tests against it; it does not run this build).
 */
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BUILD_DIR = join(root, 'lib/.client-build')
const partsDir = join(BUILD_DIR, 'parts')

const pieces = [
  ['__PART_I18N__', 'i18n.js'],
  ['__PART_ICONS__', 'icons.js'],
  ['__PART_STYLE_PILL__', 'styles-pill.js'],
  ['__PART_STYLE_PANEL__', 'styles-panel.js'],
  ['__PART_STYLE_SETTINGS__', 'styles-settings.js'],
  ['__PART_STYLES__', 'styles.js'],
  ['__PART_FORMAT__', 'format.js'],
  ['__PART_STORE__', 'store.js'],
  ['__PART_API__', 'api.js'],
  ['__PART_DIALOG__', 'dialog.js'],
  ['__PART_SNAPSHOT__', 'snapshot.js'],
  ['__PART_PANEL_GROUPS__', 'panel-groups.js'],
  ['__PART_PANEL__', 'panel.js'],
  ['__PART_SETTINGS_ITEMS__', 'settings-items.js'],
  ['__PART_SETTINGS__', 'settings.js'],
  ['__PART_PILL__', 'pill.js'],
  ['__PART_APPLY__', 'apply.js'],
]

// 1. Compile client TS → lib/.client-build/parts/*.js
execSync('npx tsc -p tsconfig.client.json', { cwd: root, stdio: 'inherit' })

// 2. Splice compiled parts into the template
let out = readFileSync(join(root, 'lib/client.src.js'), 'utf8')
for (const [placeholder, file] of pieces) {
  if (!out.includes(placeholder)) {
    throw new Error('client.src.js is missing the ' + placeholder + ' placeholder')
  }
  const part = readFileSync(join(partsDir, file), 'utf8')
  // Function-style replacement: part text may contain $& / $1 sequences.
  out = out.replaceAll(placeholder, () => part)
}

if (out.includes('__PART_')) {
  throw new Error('build left an unresolved __PART_*__ placeholder in client.js')
}

writeFileSync(join(root, 'lib/client.js'), out)

// 3. Clean up the temporary client build directory
rmSync(BUILD_DIR, { recursive: true, force: true })

const lines = out.split('\n').length
console.log('built lib/client.js (' + out.length + ' bytes, ' + lines + ' lines)')
