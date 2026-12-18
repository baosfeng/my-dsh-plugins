/**
 * dsh-my-memory — 注入渲染与数据源的测试（issue #502 改版）。
 *
 * 三件事必须锁死：
 *  1. 只注入全局层 + 当前项目，**别的项目一条都不进**（跨项目污染回归）；
 *  2. 超预算时按「全局在前、项目在后、各文件尾部截断」丢，并写明剩余条数（绝不静默丢）；
 *  3. 每段标题带**真实文件名**——agent 据此才知道该往哪个 target 写 / 改哪一条。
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

/** 一个文件分组。 */
const file = (name, role, lines) => ({ file: name, role, lines })

/** 全局层的标准分组。 */
const globalOf = (userLines, feedbackLines = []) => ({
  label: '全局层',
  files: [file('user.md', '用户要求 / 习惯', userLines), file('feedback.md', '纠正过的做法 + 正确做法', feedbackLines)],
})

/** 项目层的标准分组。 */
const projectOf = (decisionLines, pitfallLines = []) => ({
  label: 'my-dsh-plugins（本项目）',
  files: [file('decisions.md', '决策 + 理由', decisionLines), file('pitfalls.md', '坑 + 绕法', pitfallLines)],
})

test('按文件分组渲染：每段标题带层名、文件名、收什么、条数', () => {
  const text = renderInjection({
    global: globalOf(['跨项目偏好一'], ['被纠正的一条']),
    project: projectOf(['本项目决策']),
  })
  assert.match(text, /## 跨会话记忆/)
  assert.match(text, /### 全局层 · user\.md · 用户要求 \/ 习惯（1 条）/)
  assert.match(text, /### 全局层 · feedback\.md · 纠正过的做法 \+ 正确做法（1 条）/)
  assert.match(text, /### my-dsh-plugins（本项目） · decisions\.md · 决策 \+ 理由（1 条）/)
  assert.ok(!text.includes('pitfalls.md · 坑 + 绕法'), '空文件不出标题')
  assert.deepEqual(rows(text), ['- 跨项目偏好一', '- 被纠正的一条', '- 本项目决策'], '全局在前、文件顺序稳定')
})

test('开头就点名四个文件与 target 对应关系，agent 不必猜写到哪', () => {
  const text = renderInjection({ global: globalOf(['一条']), project: projectOf([]) })
  for (const name of ['user.md', 'feedback.md', 'decisions.md', 'pitfalls.md']) {
    assert.ok(text.includes(name), '注入里必须出现文件名 ' + name)
  }
  assert.match(text, /agent_memory_save/, '保留唯一写入工具的指引')
  assert.match(text, /target 就是去掉 `\.md` 的文件名/, '文件和 target 的对应关系写清楚')
})

test('四个文件全空时返回空串（宿主丢弃空 section，零成本）', () => {
  assert.equal(renderInjection({ global: globalOf([]), project: projectOf([]) }), '')
})

test('没有当前项目上下文时只渲染全局层', () => {
  const text = renderInjection({ global: globalOf(['只有这一条']), project: { label: '本项目', files: [] } })
  assert.match(text, /- 只有这一条/)
  assert.ok(!text.includes('### 本项目'), '项目分组为空时不出标题')
})

test('正文逐条注入，不截断、不摘要（30 字上限已随旧目录一起移除）', () => {
  const long = '一条很长的记忆'.repeat(8)
  const text = renderInjection({ global: globalOf([long]), project: projectOf([]) })
  assert.ok(text.includes(long), '整条原文都在，没有 … 截断')
})

test('超预算时先保全局、再丢项目层尾部，并写明剩余条数', () => {
  const many = Array.from({ length: 40 }, (_, i) => '项目条目 ' + (i + 1))
  const text = renderInjection({
    global: globalOf(['必须保留的全局条目']),
    project: projectOf(many),
    maxBytes: 900,
  })
  assert.match(text, /- 必须保留的全局条目/, '全局层整体优先，不被项目层挤掉')
  assert.match(text, /另有 \d+ 条超出注入预算未展开/, '剩余条数明示，绝不静默丢')
  assert.ok(rows(text).length < many.length, '确实有条目被预算挡下')
})

test('预算上限是 20 KB（当前真实库约 13 KB，留一半余量）', () => {
  assert.equal(MAX_INJECT_BYTES, 20480)
})

test('数据源按文件切分：只读全局层与当前项目，别的项目不参与', async () => {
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
  assert.deepEqual(
    groups.global.files.map((f) => f.file),
    ['user.md', 'feedback.md'],
  )
  assert.deepEqual(
    groups.global.files.map((f) => f.lines),
    [['全局偏好'], ['全局纠正']],
  )
  assert.deepEqual(
    groups.project.files.map((f) => f.file),
    ['decisions.md', 'pitfalls.md'],
  )
  assert.deepEqual(
    groups.project.files.map((f) => f.lines),
    [['本项目的决策'], ['本项目的坑']],
  )
  assert.equal(groups.project.label, 'my-project（本项目）')
  assert.equal(groups.project.files[0].role, '决策 + 理由', '角色随文件走，标题才说得清')

  const text = renderInjection(groups)
  assert.match(text, /### my-project（本项目） · decisions\.md · 决策 \+ 理由（1 条）/)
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
  assert.deepEqual(groups.global.files[0].lines, ['全局偏好'])
  assert.deepEqual(groups.project.files, [], '没有 cwd 时不猜项目')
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

test('缓存按项目前缀隔离：同一个 1 秒窗口内切换 cwd 不会拿到上一个项目的记忆', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-inject-switch-'))
  process.env.DSH_HOME = home
  const base = join(home, 'agent-memory', 'projects')
  await mkdir(join(base, 'proj-a'), { recursive: true })
  await mkdir(join(base, 'proj-b'), { recursive: true })
  await writeFile(join(base, 'proj-a', 'decisions.md'), '- A 项目的决策\n', 'utf8')
  await writeFile(join(base, 'proj-b', 'decisions.md'), '- B 项目的决策\n', 'utf8')

  let t = 1000
  const prefixes = { a: 'projects/proj-a/', b: 'projects/proj-b/' }
  const view = createInjectView({
    projectNames: () => ({ 'proj-a': 'A', 'proj-b': 'B' }),
    revalidateMs: 1000,
    now: () => t,
    prefixOf: (cwd) => prefixes[cwd] ?? '',
  })

  assert.match(JSON.stringify(view.groups('a')), /A 项目的决策/)
  t = 1100
  const b = view.groups('b')
  assert.match(JSON.stringify(b), /B 项目的决策/, 'B 项目拿自己的记忆')
  assert.ok(!JSON.stringify(b).includes('A 项目的决策'), 'B 项目绝不拿到 A 项目的缓存')
  t = 1200
  assert.match(JSON.stringify(view.groups('a')), /A 项目的决策/, 'A 的缓存仍独立有效')
  await rm(home, { recursive: true, force: true })
})
