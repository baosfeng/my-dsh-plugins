/**
 * dsh-my-memory — 注入渲染与数据源的测试（issue #502 改版）。
 *
 * 两件事必须锁死：
 *  1. 只注入全局层 + 当前项目，**别的项目一条都不进**（跨项目污染回归）；
 *  2. 超预算时按「全局优先、项目层尾部截断」丢，并写明剩余条数（绝不静默丢）。
 */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { MAX_INJECT_BYTES, renderInjection } from '../lib/agent-memory/inject.js'
import { createInjectView, projectPrefixOf } from '../lib/agent-memory/inject-source.js'

/** 注入文本里的条目行（- 开头）。 */
const rows = (text) => text.split('\n').filter((line) => line.startsWith('- '))

test('两组都渲染：全局层在前、当前项目在后，标题带条数', () => {
  const text = renderInjection({
    global: { label: '全局', lines: ['跨项目偏好一', '跨项目偏好二'] },
    project: { label: 'my-dsh-plugins（本项目）', lines: ['本项目决策'] },
  })
  assert.match(text, /## 跨会话记忆/)
  assert.match(text, /### 全局（2 条）/)
  assert.match(text, /### my-dsh-plugins（本项目）（1 条）/)
  assert.deepEqual(rows(text), ['- 跨项目偏好一', '- 跨项目偏好二', '- 本项目决策'], '全局优先、顺序稳定')
})

test('两组都空时返回空串（宿主丢弃空 section，零成本）', () => {
  assert.equal(renderInjection({ global: { label: '全局', lines: [] }, project: { label: '本项目', lines: [] } }), '')
})

test('只有全局层时只渲染全局（没有当前项目上下文）', () => {
  const text = renderInjection({
    global: { label: '全局', lines: ['只有这一条'] },
    project: { label: '本项目', lines: [] },
  })
  assert.match(text, /- 只有这一条/)
  assert.ok(!text.includes('### 本项目'), '项目分组为空时不出标题')
})

test('正文逐条注入，不截断、不摘要（30 字上限已随旧目录一起移除）', () => {
  const long = '一条很长的记忆'.repeat(8)
  const text = renderInjection({ global: { label: '全局', lines: [long] }, project: { label: '本项目', lines: [] } })
  assert.ok(text.includes(long), '整条原文都在，没有 … 截断')
})

test('超预算时按全局优先丢弃项目层尾部，并写明剩余条数', () => {
  const many = Array.from({ length: 40 }, (_, i) => '项目条目 ' + (i + 1))
  const text = renderInjection({
    global: { label: '全局', lines: ['必须保留的全局条目'] },
    project: { label: '本项目', lines: many },
    maxBytes: 600,
  })
  assert.match(text, /- 必须保留的全局条目/, '全局层整体优先，不被项目层挤掉')
  assert.match(text, /另有 \d+ 条超出注入预算未展开/, '剩余条数明示，绝不静默丢')
  assert.ok(rows(text).length < many.length, '确实有条目被预算挡下')
})

test('预算上限是 20 KB（当前真实库约 11 KB，留一倍余量）', () => {
  assert.equal(MAX_INJECT_BYTES, 20480)
})

test('数据源只读全局层与当前项目：别的项目的文件不参与', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-inject-view-'))
  process.env.DSH_HOME = home
  const base = join(home, 'agent-memory')
  await mkdir(join(base, 'projects', 'currentproj'), { recursive: true })
  await mkdir(join(base, 'projects', 'otherproj'), { recursive: true })
  await writeFile(join(base, 'user.md'), '- 全局偏好\n', 'utf8')
  await writeFile(join(base, 'feedback.md'), '- 全局纠正\n', 'utf8')
  await writeFile(join(base, 'projects', 'currentproj', 'decisions.md'), '- 本项目的决策\n', 'utf8')
  await writeFile(join(base, 'projects', 'currentproj', 'pitfalls.md'), '- 本项目的坑\n', 'utf8')
  await writeFile(join(base, 'projects', 'otherproj', 'decisions.md'), '- 别的项目的决策\n', 'utf8')

  const view = createInjectView({
    projectNames: () => ({ currentproj: 'my-project' }),
    revalidateMs: 0,
    prefixOf: (cwd) => (cwd === '' ? '' : 'projects/currentproj/'),
  })
  const groups = view.groups('/work/my-project')
  assert.deepEqual(groups.global.lines, ['全局偏好', '全局纠正'])
  assert.deepEqual(groups.project.lines, ['本项目的决策', '本项目的坑'])
  assert.equal(groups.project.label, 'my-project（本项目）')

  const text = renderInjection(groups)
  assert.ok(!text.includes('别的项目的决策'), '其他项目的条目一条都不进上下文')

  await rm(home, { recursive: true, force: true })
})

test('没有会话 cwd 时只注入全局层', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-inject-nocwd-'))
  process.env.DSH_HOME = home
  const base = join(home, 'agent-memory')
  await mkdir(base, { recursive: true })
  await writeFile(join(base, 'user.md'), '- 全局偏好\n', 'utf8')
  const view = createInjectView({ projectNames: () => ({}), revalidateMs: 0 })
  const groups = view.groups('')
  assert.deepEqual(groups.global.lines, ['全局偏好'])
  assert.deepEqual(groups.project.lines, [], '没有 cwd 时不猜项目')
  await rm(home, { recursive: true, force: true })
})

test('projectPrefixOf 按项目根（最近的 .git 祖先）算前缀', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-inject-root-'))
  const nested = join(root, 'packages', 'app')
  await mkdir(join(root, '.git'), { recursive: true })
  await mkdir(nested, { recursive: true })
  const prefix = projectPrefixOf(nested)
  assert.match(prefix, /^projects\/[0-9a-f]{12}\/$/)
  assert.equal(projectPrefixOf(root), prefix, '子目录与项目根算同一个前缀')
  assert.equal(projectPrefixOf(''), '')
  await rm(root, { recursive: true, force: true })
})
