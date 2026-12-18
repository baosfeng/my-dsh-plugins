/**
 * dsh-my-memory — agent 记忆的**当前会话视图**（全量注入的数据源）。
 *
 * 为什么同步：宿主组装系统提示词时 section.text() 是同步契约，异步读首轮必空
 * （注入直接丢一轮）。这里同步读 4 个小文件（各 ≤16 KB），按项目前缀各自
 * 缓存 1 秒；缓存键是项目前缀，绝不把上一个项目的缓存给另一个项目。
 *
 * 只读两组：全局层（user.md / feedback.md）与**当前项目**（decisions.md /
 * pitfalls.md）。其他项目在这里就不进结果——跨项目污染在数据源处根除。
 *
 * 分组按**文件**切（每个文件单独一段，标题带文件名与收什么）：agent 拿到条目
 * 后要知道它住在 user.md 还是 feedback.md，才不会在改 / 删时猜错 target。
 */
import { readFileSync, statSync } from 'node:fs'

import { indexFile } from './paths.js'
import { dirname, join, normalize, resolve } from 'node:path'

import { absoluteFileOf, entryLinesOf } from './paths.js'
import type { InjectFile, InjectGroup } from './inject.js'
import { projectIdOf } from '../store.js'

/** 全局层文件（跨项目通用，永远注入）。 */
const GLOBAL_FILES: readonly string[] = Object.freeze(['user.md', 'feedback.md'])

/** 当前项目层的文件。 */
const PROJECT_FILES: readonly string[] = Object.freeze(['decisions.md', 'pitfalls.md'])

/**
 * 文件的角色（一句话）：进注入标题，也解释「为什么这条属于这个 target」。
 *
 * 与 tools.ts 的 TARGETS 同一份事实，改一处要一起看。
 */
const ROLE_OF: Readonly<Record<string, string>> = Object.freeze({
  'user.md': '用户要求 / 习惯',
  'feedback.md': '纠正过的做法 + 正确做法',
  'decisions.md': '决策 + 理由',
  'pitfalls.md': '坑 + 绕法',
})

/** 文件名 → 角色（缺省空串，不猜）。 */
function roleOf(file: string): string {
  return ROLE_OF[file] ?? ''
}

/** 把一次读取结果切成按文件的分组（空文件交给渲染侧跳过）。 */
function toFiles(files: readonly string[], read: ReadGroup): InjectFile[] {
  return files.map((file, i) => ({ file, role: roleOf(file), lines: read.perFile[i] ?? [] }))
}

/** 指纹校验的最小间隔（毫秒）：系统提示词每轮求值都调 text()。 */
const DEFAULT_REVALIDATE_MS = 1000

/**
 * 同步找项目根：最近的含 `.git` 目录的祖先，找不到就用 cwd 本身。
 *
 * 与 dsh-shared 的异步 findProjectRoot 同语义（dsh-shared 那份是 Promise，
 * 同步组装里等不了）；两处判据一致，改动时一起看。
 */
function findProjectRootSync(cwd: string): string {
  let current = resolve(cwd)
  for (;;) {
    try {
      if (statSync(join(current, '.git')).isDirectory()) return current
    } catch {
      // 没有 .git，继续往上
    }
    const parent = dirname(current)
    if (parent === current) return resolve(cwd)
    current = parent
  }
}

/** 会话 cwd → 项目前缀（projects/<id>/）；空 cwd 返回空串。 */
export function projectPrefixOf(cwd: string): string {
  if (cwd.trim() === '') return ''
  return 'projects/' + projectIdOf(findProjectRootSync(cwd)) + '/'
}

/** 一组文件的读取结果（指纹 + 逐文件条目行）。 */
interface ReadGroup {
  stamp: string
  perFile: string[][]
}

/** 同步读一组文件：逐文件条目行 + 指纹（名字 / mtime / 大小，缺失记 -）。 */
function readGroup(prefix: string, files: readonly string[]): ReadGroup {
  const perFile: string[][] = []
  const stamps: string[] = []
  for (const file of files) {
    const name = prefix + file
    try {
      const absolute = absoluteFileOf(name)
      const st = statSync(absolute)
      stamps.push(name + ':' + String(st.mtimeMs) + ':' + String(st.size))
      perFile.push(entryLinesOf(readFileSync(absolute, 'utf8')))
    } catch {
      stamps.push(name + ':-')
      perFile.push([])
    }
  }
  return { stamp: stamps.join('|'), perFile }
}

/**
 * 同步读 index.json 的项目名映射（首轮组装时内存态 index 可能还没 load 完，
 * 只靠它会让标题退回 hash 前缀）。
 *
 * 读失败 / 缺失一律空表：展示名不值得让注入失败。
 */
function syncProjectNames(): Record<string, string> {
  try {
    const raw = JSON.parse(readFileSync(indexFile(), 'utf8')) as { projects?: unknown }
    const projects = raw.projects
    if (projects !== null && typeof projects === 'object') return projects as Record<string, string>
  } catch {
    // 缺失或损坏：退回 id 前缀
  }
  return {}
}

/** 项目可读名（index 里记下的仓库名；缺失时用 id 前 6 位）。 */
function projectLabelOf(prefix: string, names: Record<string, string>): string {
  const parts = prefix.split('/')
  if (parts[0] !== 'projects' || parts.length < 2) return '本项目'
  const id = parts[1] ?? ''
  const label = names[id] ?? ''
  return label === '' ? '本项目 ' + id.slice(0, 6) : label + '（本项目）'
}

/** 注入视图：每次组装取一次当前分组（按项目前缀节流，窗口内不重复读盘）。 */
export interface InjectView {
  groups: (cwd: string) => { global: InjectGroup; project: InjectGroup }
}

/** 注入视图值：全局层 + 一个项目层。 */
type InjectViewValue = { global: InjectGroup; project: InjectGroup }

/** 按项目前缀保留的缓存条目上限；超出时淘汰最早插入的条目。 */
const MAX_CACHED_PROJECTS = 32

/** 注入视图的依赖（阈值 / 时钟可注入，测试不必 sleep 真实的一秒）。 */
export interface InjectViewDeps {
  /** 项目 id → 可读名（与面板共用同一份 index 记录）。 */
  projectNames: () => Record<string, string>
  /** 指纹校验阈值（毫秒，默认 1000）。 */
  revalidateMs?: number
  /** 时钟（默认 Date.now）。 */
  now?: () => number
  /** 会话 cwd → 项目前缀（默认 projectPrefixOf；测试可注入避免依赖 .git）。 */
  prefixOf?: (cwd: string) => string
}

/** 构造注入视图。 */
export function createInjectView(deps: InjectViewDeps): InjectView {
  const revalidateMs = deps.revalidateMs ?? DEFAULT_REVALIDATE_MS
  const now = deps.now ?? Date.now
  const prefixOf = deps.prefixOf ?? projectPrefixOf
  const cache = new Map<string, { checkedAt: number; value: InjectViewValue }>()
  const empty: InjectViewValue = { global: { label: '全局层', files: [] }, project: { label: '本项目', files: [] } }

  /** 只按当前项目前缀读两组，不读写其它项目的缓存。 */
  const build = (prefix: string): InjectViewValue => {
    const globalRead = readGroup('', GLOBAL_FILES)
    const projectRead: ReadGroup =
      prefix === '' ? { stamp: '', perFile: PROJECT_FILES.map(() => []) } : readGroup(prefix, PROJECT_FILES)
    return {
      global: { label: '全局层', files: toFiles(GLOBAL_FILES, globalRead) },
      project: {
        label: prefix === '' ? '本项目' : projectLabelOf(prefix, { ...syncProjectNames(), ...deps.projectNames() }),
        // 没有项目上下文时整层留空：不猜项目，注入里连空标题都不出现。
        files: prefix === '' ? [] : toFiles(PROJECT_FILES, projectRead),
      },
    }
  }

  return {
    groups: (cwd) => {
      let prefix: string
      try {
        prefix = prefixOf(cwd)
      } catch {
        return empty
      }
      const at = now()
      const cached = cache.get(prefix)
      if (cached !== undefined && at - cached.checkedAt < revalidateMs) return cached.value
      try {
        const value = build(prefix)
        cache.set(prefix, { checkedAt: at, value })
        if (cache.size > MAX_CACHED_PROJECTS) {
          const oldest = cache.keys().next().value
          if (oldest !== undefined) cache.delete(oldest)
        }
        return value
      } catch {
        // 只回退到**本项目**上一次的结果；没有就返回空，绝不拿别的项目的缓存。
        return cached?.value ?? empty
      }
    },
  }
}

/** 目录名（按分隔符取最后一段）——写入时记录项目可读名用。 */
export function projectLabelFromCwd(cwd: string): string {
  const parts = normalize(cwd)
    .split('/')
    .filter((part) => part !== '')
  return parts.length === 0 ? '' : (parts[parts.length - 1] ?? '')
}
