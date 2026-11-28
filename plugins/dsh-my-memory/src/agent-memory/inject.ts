/**
 * dsh-my-memory — agent 记忆的注入正文渲染（纯函数，无 I/O）。
 *
 * 为什么改成全量正文：旧版只注入 30 字摘要，agent 要正文还得 read 一次；而且
 * 目录把**别的项目**的条目也摊进来，造成跨项目污染。现在只注入「全局层 + 当前
 * 项目」的四个文件，每条原文直接进系统提示词，其他项目一条都不进上下文。
 *
 * 为什么按**文件**分组、标题写文件名：早先只按层分组（「全局」「本项目」），
 * agent 看得到条目却不知道它住在 user.md 还是 feedback.md——改 / 删只能猜 target，
 * 猜错时 `replace` 在错的文件里匹配不到，还会把纠正写成一条新条目。标题写明文件名
 * 之后，「这条属于哪个 target」在上下文里就是确定的。
 *
 * 预算纪律：超 MAX_INJECT_BYTES 时按「全局层在前、项目层在后、各层尾部截断」丢，
 * 并在末尾写明剩余条数——绝不静默丢；被截条目仍可在设置页面板查看。
 */

/** 注入正文的字节上限（UTF-8）：当前真实库约 13 KB，留一半余量。 */
export const MAX_INJECT_BYTES = 20480

/** 一个记忆文件的分组（标题里点名文件，agent 据此选 target）。 */
export interface InjectFile {
  /** 文件名（user.md / feedback.md / decisions.md / pitfalls.md）。 */
  file: string
  /** 该文件收什么（一句话，帮助 agent 选对文件）。 */
  role: string
  /** 条目行（已去掉列表符号）。 */
  lines: string[]
}

/** 一层（全局层 / 当前项目层）下的文件分组。 */
export interface InjectGroup {
  /** 层名：'全局层' 或 '<项目名>（本项目）'。 */
  label: string
  /** 该层的文件；空文件不渲染。 */
  files: InjectFile[]
}

/** 渲染参数。 */
export interface InjectInput {
  global: InjectGroup
  project: InjectGroup
  /** 字节预算（缺省 MAX_INJECT_BYTES）。 */
  maxBytes?: number
}

const HEAD = [
  '## 跨会话记忆',
  '',
  '我自己维护的跨会话记忆，**每条原文都在下面**（不评分、不截断），按文件分组：',
  '全局层：`user.md` = 用户要求 / 习惯；`feedback.md` = 被纠正的做法 + 正确做法。',
  '本项目：`decisions.md` = 决策 + 理由；`pitfalls.md` = 坑 + 绕法。',
  '',
  '写入用 `agent_memory_save`，target 就是去掉 `.md` 的文件名；纠正用 replace（只在同一个 target 文件里替换，先看清这条属于哪个文件）；删除去设置页「记忆 → Agent 记忆」。',
].join('\n')

/** 一个文件分组的标题行：层名 · 文件名 · 收什么（条数）。 */
function headingOf(group: InjectGroup, file: InjectFile): string {
  return '### ' + group.label + ' · ' + file.file + ' · ' + file.role + '（' + file.lines.length + ' 条）'
}

/** 预算状态（行 + 已用字节 + 丢弃计数）。 */
interface Emit {
  rows: string[]
  bytes: number
  dropped: number
}

/**
 * 逐条追加一个文件分组：标题放不下就整组丢弃并计入 dropped（半个分组比没有更
 * 容易误读），条目超预算就停并累计丢弃数。
 */
function emitFile(state: Emit, group: InjectGroup, file: InjectFile, maxBytes: number): void {
  if (file.lines.length === 0) return
  const heading = headingOf(group, file)
  const headingSize = Buffer.byteLength(heading, 'utf8') + 1
  if (state.bytes + headingSize > maxBytes) {
    state.dropped += file.lines.length
    return
  }
  state.rows.push('', heading)
  state.bytes += headingSize
  for (const line of file.lines) {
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

/** 渲染一层（按文件顺序）。 */
function emitGroup(state: Emit, group: InjectGroup, maxBytes: number): void {
  for (const file of group.files) emitFile(state, group, file, maxBytes)
}

/**
 * 渲染注入正文。
 *
 * @returns 完整 section 文本；四个文件都为空时返回空串（宿主丢弃空 section，零成本）。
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
