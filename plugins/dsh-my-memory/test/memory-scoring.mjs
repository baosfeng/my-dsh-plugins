/**
 * dsh-my-memory — issue #78 progressive memory indexing tests:
 * structured metadata defaults (legacy-compatible), same-theme detection,
 * progressive merge (confidence up / content update / conflict marker).
 *
 * 注入侧（评分 / top-N / 恒定通道）已删除：全局记忆每轮全量注入，选择逻辑
 * 不再存在，相关断言随之移除（见 test/prompt.mjs）。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import {
  CATEGORIES,
  DEFAULT_CATEGORY,
  MAX_CONFIDENCE,
  categoryLabel,
  mergeCandidate,
  sameTheme,
  themeKeyOf,
  withDefaults,
} from '../lib/memory-scoring.js'

const NOW = 1_800_000_000_000

test('withDefaults fills legacy items with issue #78 metadata defaults', () => {
  const legacy = { id: 'old', desc: '旧条目', createdAt: 1, updatedAt: 2 }
  const upgraded = withDefaults(legacy, NOW)
  assert.equal(upgraded.category, DEFAULT_CATEGORY, 'legacy items default to fact')
  assert.equal(upgraded.confidence, 1, 'legacy items start at confidence 1')
  assert.equal(upgraded.status, 'active')
  assert.deepEqual(upgraded.source, { sessionId: '', at: 0 }, 'empty source default')
  assert.deepEqual(upgraded.relatedIds, [], 'empty relatedIds default')
  assert.deepEqual(upgraded.history, [], 'empty history default')
  assert.equal(upgraded.desc, '旧条目', 'desc preserved verbatim')
})

test('withDefaults keeps existing metadata and tolerates junk input', () => {
  const item = {
    id: 'a',
    desc: '偏好',
    createdAt: 1,
    updatedAt: 2,
    category: 'preference',
    confidence: 3,
    status: 'conflict-pending',
    source: { sessionId: 's1', at: 5 },
    relatedIds: ['x'],
    history: [{ at: 1, action: 'reinforce', desc: '旧' }],
  }
  const kept = withDefaults(item, NOW)
  assert.equal(kept.category, 'preference')
  assert.equal(kept.confidence, 3)
  assert.equal(kept.status, 'conflict-pending')
  assert.equal(kept.source.sessionId, 's1')
  assert.equal(kept.relatedIds.length, 1)
  assert.equal(kept.history.length, 1)
  // 容错
  const junk = withDefaults({ id: 'b', desc: 'x', createdAt: 1, updatedAt: 2, confidence: 0, status: 'bogus' }, NOW)
  assert.equal(junk.confidence, 1, 'confidence < 1 falls back')
  assert.equal(junk.status, 'active', 'unknown status falls back')
  assert.equal(withDefaults(null, NOW).id, '', 'null input tolerated')
})

test('CATEGORIES covers the issue #78 taxonomy with zh labels', () => {
  assert.deepEqual(CATEGORIES, ['preference', 'fact', 'project', 'stack', 'workflow'])
  assert.equal(categoryLabel('preference'), '偏好')
  assert.equal(categoryLabel('stack'), '技术栈')
  assert.equal(categoryLabel('nope'), '事实', 'unknown category falls back to fact')
})

test('themeKeyOf combines category and normalized desc', () => {
  const a = themeKeyOf({ desc: '回复使用中文', category: 'preference', id: 'x', createdAt: 1, updatedAt: 2 })
  const b = themeKeyOf({ desc: '回复使用中文', category: 'preference', id: 'y', createdAt: 1, updatedAt: 2 })
  const c = themeKeyOf({ desc: '回复使用英文', category: 'preference', id: 'z', createdAt: 1, updatedAt: 2 })
  assert.equal(a, b, 'same theme key for same normalized desc')
  assert.notEqual(a, c, 'different desc → different key')
})

test('sameTheme requires same category and contained normalized text', () => {
  const base = { id: 'a', desc: '回复使用中文', category: 'preference', createdAt: 1, updatedAt: 2 }
  const worded = { id: 'b', desc: '回复必须使用中文', category: 'preference', createdAt: 1, updatedAt: 2 }
  const english = { id: 'c', desc: '回复使用英文', category: 'preference', createdAt: 1, updatedAt: 2 }
  const fact = { id: 'd', desc: '回复使用中文', category: 'fact', createdAt: 1, updatedAt: 2 }
  const stack = { id: 'e', desc: '回复使用中文', category: 'stack', createdAt: 1, updatedAt: 2 }
  const factOther = { id: 'f', desc: '我在写另一个东西', category: 'fact', createdAt: 1, updatedAt: 2 }
  assert.equal(sameTheme(base, worded), true, 'same intent, stronger wording → same theme')
  assert.equal(sameTheme(base, english), false, 'opposite conclusion → different theme')
  assert.equal(sameTheme(base, fact), true, 'default-fact manual entry merges into a real category (no duplicate rows)')
  assert.equal(sameTheme(base, stack), false, 'two explicit categories stay distinct (no cross-dimension collapse)')
  assert.equal(sameTheme(base, factOther), false, 'different desc + different category → not the same theme')
  assert.equal(sameTheme(base, { ...base }), true, 'identical items are the same theme')
})

test('mergeCandidate adds a brand-new theme with confidence 1 and source', () => {
  const candidate = {
    id: 'cand-1',
    desc: '回复使用中文',
    category: 'preference',
    source: { sessionId: 's1', at: NOW },
    createdAt: NOW,
  }
  const result = mergeCandidate([], candidate, NOW)
  assert.equal(result.outcome, 'added')
  assert.equal(result.items.length, 1)
  const item = result.items[0]
  assert.equal(item.confidence, 1)
  assert.equal(item.desc, '回复使用中文')
  assert.equal(item.source.sessionId, 's1')
  assert.equal(item.status, 'active')
})

test('mergeCandidate reinforces the same theme: confidence+1 and content update', () => {
  const existing = [
    {
      id: 'm1',
      desc: '回复使用中文',
      category: 'preference',
      createdAt: 1,
      updatedAt: 2,
      confidence: 1,
      status: 'active',
    },
  ]
  const candidate = {
    id: 'cand-2',
    desc: '回复使用中文',
    category: 'preference',
    source: { sessionId: 's2', at: NOW },
    createdAt: NOW,
  }
  const result = mergeCandidate(existing, candidate, NOW)
  assert.equal(result.outcome, 'reinforced')
  assert.equal(result.items.length, 1, 'no duplicate row')
  const item = result.items[0]
  assert.equal(item.confidence, 2, 'confidence raised on repeat')
  assert.equal(item.updatedAt, NOW, 'updatedAt refreshed')
  assert.equal(item.history.length, 1, 'evolution history recorded')
  assert.equal(item.history[0].action, 'reinforce')
  assert.equal(item.status, 'active')
})

test('mergeCandidate caps confidence at MAX_CONFIDENCE across repeats', () => {
  let items = []
  for (let i = 0; i < MAX_CONFIDENCE + 3; i += 1) {
    const candidate = {
      id: `cand-${i}`,
      desc: '重复的偏好',
      category: 'preference',
      source: { sessionId: 's', at: NOW + i },
      createdAt: NOW + i,
    }
    items = mergeCandidate(items, candidate, NOW + i).items
  }
  const top = items[0]
  assert.equal(top.confidence, MAX_CONFIDENCE, 'confidence never exceeds the cap')
  assert.equal(items.length, 1, 'same theme never duplicates')
})

test('mergeCandidate marks a conflict when the same theme diverges in wording', () => {
  const existing = [
    {
      id: 'm1',
      desc: '回复使用中文',
      category: 'preference',
      createdAt: 1,
      updatedAt: 2,
      confidence: 2,
      status: 'active',
    },
  ]
  const candidate = {
    id: 'cand-3',
    desc: '回复必须使用中文，代码注释也要中文',
    category: 'preference',
    source: { sessionId: 's3', at: NOW },
    createdAt: NOW,
  }
  const result = mergeCandidate(existing, candidate, NOW)
  assert.equal(result.outcome, 'conflicted')
  const item = result.items[0]
  assert.equal(item.desc, '回复必须使用中文，代码注释也要中文', 'new content takes effect (user confirmed it)')
  assert.equal(item.status, 'conflict-pending', 'conflict marked pending')
  assert.equal(item.confidence, 3, 'confidence still raised')
  assert.equal(item.history.length, 1)
  assert.equal(item.history[0].action, 'conflict', 'history records the conflict update')
})
