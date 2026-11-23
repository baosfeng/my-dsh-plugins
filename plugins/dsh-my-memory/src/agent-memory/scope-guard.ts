/**
 * dsh-my-memory — agent 记忆的**作用域与护栏**（从 tools.ts 拆出：400 行门禁）。
 *
 * 只做「写到哪里」的判定：
 *  - 会话 cwd 的读取（拼项目作用域用）；
 *  - 全局层写入护栏：含项目专属标识的条目不许进 user.md / feedback.md。
 *
 * 项目别名解析已随工具面收敛一起移除：agent 现在只写 `target`（decisions /
 * pitfalls / user / feedback），项目前缀由系统按会话 cwd 解析，不再暴露路径。
 */
import { basename } from 'node:path'

/** 会话 cwd（用于拼项目作用域路径）。 */
export function cwdOf(exec: unknown): string {
  const agent = (exec as { agent?: { session?: { header?: { cwd?: string } } } } | undefined)?.agent
  return agent?.session?.header?.cwd ?? ''
}

/** 全局层文件（agent 可写，但要过「通用性」护栏）。 */
const GLOBAL_FILES: ReadonlySet<string> = new Set(['user.md', 'feedback.md', 'MEMORY.md'])

/** 项目专属标识：带扩展名的仓库内路径、本机地址、端口。 */
const PROJECT_MARKERS: readonly RegExp[] = Object.freeze([
  /\bscripts\/[\w.-]+/, // scripts/debug-cli.sh
  /\bsrc\/[\w-]+\/[\w.-]+/, // src/client/foo.ts
  /\bapps\/[\w-]+\/[\w.-]+/, // apps/web/src/x.ts
  /\b\d{1,3}(?:\.\d{1,3}){3}\b/, // 124.222.x.x
  /\blocalhost:\d{2,5}\b/, // localhost:3080
])

/**
 * 全局层写入护栏：**含项目专属标识的条目不许进全局**。
 *
 * 这是确定性规则、不是模型判断：一条「走 scripts/debug-cli.sh」写进全局，
 * 就会在每个项目里误导 agent（真实事故就是这么发生的）。判据只认「这条
 * 内容里有没有指向某个具体仓库的东西」，命中就要求改写进项目层——误判的
 * 代价是 agent 改写一次，漏判的代价是全局污染，两者不对称。
 *
 * @returns null 表示放行；否则返回给 agent 的可操作提示。
 */
export function globalScopeReject(name: unknown, content: unknown, cwd: string): string | null {
  if (typeof name !== 'string' || !GLOBAL_FILES.has(name)) return null
  if (typeof content !== 'string') return null
  const repo = cwd === '' ? '' : basename(cwd)
  const haystack = content
  const hit = PROJECT_MARKERS.find((pattern) => pattern.test(haystack))
  if (hit !== undefined) {
    return '这条含项目专属标识（路径 / 地址 / 端口），请写 projects/current/…；全局层只放跨项目通用的能力'
  }
  if (repo.length >= 4 && haystack.includes(repo)) {
    return `这条点名了当前仓库（${repo}），请写 projects/current/…；只有换个项目仍成立的内容才进全局`
  }
  return null
}
