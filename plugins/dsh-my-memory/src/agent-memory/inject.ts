/**
 * dsh-my-memory — agent 记忆的注入正文渲染（纯函数，无 I/O）。
 *
 * 为什么改成全量正文：旧版只注入 30 字摘要，agent 要正文还得 read 一次；而且
 * 目录把**别的项目**的条目也摊进来，造成跨项目污染。现在只注入两组——全局层
 * （user.md / feedback.md）与**当前项目**（decisions.md / pitfalls.md），每条原文
 * 直接进系统提示词，其他项目一条都不进上下文。
 *
 * 预算纪律：超 MAX_INJECT_BYTES 时按「全局优先、项目层尾部截断」丢，并在末尾
 * 写明剩余条数——绝不静默丢；被截条目仍可在设置页面板查看。
 */

/** 注入正文的字节上限（UTF-8）：当前真实库约 11 KB，留一倍余量。 */
export const MAX_INJECT_BYTES = 20480

/** 一组条目（标题 + 条目行）。 */
export interface InjectGroup {
  label: string
  lines: string[]
}

/** 渲染参数。 */
export interface InjectInput {
  global: InjectGroup
  project: InjectGroup
  /** 字节预算（缺省 MAX_INJECT_BYTES）。 */
  maxBytes?: number
}

/** 固定开场：只说清「正文就在下面、怎么改」，规则放工具描述里省常驻预算。 */
const HEAD = [
  '## 跨会话记忆',
  '',
  '我自己维护的跨会话记忆：全局层 + 当前项目，**每条原文都在下面**（不评分、不截断）。',
  '新增一条用 `agent_memory_save`；改 / 删去设置页「记忆 → Agent 记忆」。',
].join('\n')

/** 一组的标题行。 */
function headingOf(group: InjectGroup): string {
  return '### ' + group.label + '（' + group.lines.length + ' 条）'
}

/** 预算状态（行 + 已用字节 + 丢弃计数）。 */
interface Emit {
  rows: string[]
  bytes: number
  dropped: number
}

/**
 * 追加一组：标题放不下就整组丢弃并计入 dropped（半个分组比没有更容易误读）；
 * 逐条判预算，超了就停并累计丢弃数。
 */
function emitGroup(state: Emit, group: InjectGroup, maxBytes: number): void {
  if (group.lines.length === 0) return
  const heading = headingOf(group)
  const headingSize = Buffer.byteLength(heading, 'utf8') + 1
  if (state.bytes + headingSize > maxBytes) {
    state.dropped += group.lines.length
    return
  }
  state.rows.push('', heading)
  state.bytes += headingSize
  for (const line of group.lines) {
    const row = '- ' + line
    const size = Buffer.byteLength(row, 'utf8') + 1
    if (state.bytes + size > maxBytes) {
      state.dropped += 1
      continue
    }
    state.rows.push(row)
    state.bytes += size
  }
}

/**
 * 渲染注入正文。
 *
 * @returns 完整 section 文本；两组都为空时返回空串（宿主丢弃空 section，零成本）。
 */
export function renderInjection(input: InjectInput): string {
  const maxBytes = input.maxBytes ?? MAX_INJECT_BYTES
  const state: Emit = { rows: [HEAD], bytes: Buffer.byteLength(HEAD, 'utf8'), dropped: 0 }
  emitGroup(state, input.global, maxBytes)
  emitGroup(state, input.project, maxBytes)
  if (state.rows.length === 1) return ''
  if (state.dropped > 0) {
    state.rows.push('', '（另有 ' + state.dropped + ' 条超出注入预算未展开，到设置页「Agent 记忆」查看）')
  }
  return state.rows.join('\n')
}
