/**
 * dsh-my-memory — 宿主 system prompt 增量更新的前言本地化。
 * 宿主的默认模板是英文；五个 section 都传 replacement，避免更新消息夹带英文。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { createMemorySection } from '../lib/prompt.js'
import { createPromptsSection } from '../lib/prompts.js'
import { createLanguageAnchorSection } from '../lib/language-anchor.js'
import { createPtcDeclarationSection } from '../lib/ptc-declaration.js'
import { createAgentMemorySection } from '../lib/agent-memory/prompt.js'

test('五个 dsh-my-memory section 都用中文 replacement 前言覆盖宿主英文模板', () => {
  const emptyGroups = {
    global: { label: '全局层', files: [] },
    project: { label: '本项目', files: [] },
  }
  const sections = [
    createMemorySection({ list: () => [] }, {}),
    createPromptsSection({ list: () => [] }, {}),
    createLanguageAnchorSection({ list: () => [] }, {}),
    createPtcDeclarationSection({ retainsState: () => false }),
    createAgentMemorySection({ groups: () => emptyGroups, cwdOf: () => '' }),
  ]
  for (const section of sections) {
    assert.equal(section.replacement, `以下内容替换早先来自 ${section.name} 的指令。`)
    assert.ok(!/^The following/.test(section.replacement), '不能退回宿主的英文默认模板')
  }
})
