/**
 * dsh-my-status-bar — git status collector.
 *
 * Request-driven: 3s TTL cache per cwd (boundedMap 32), same-cwd in-flight
 * coalescing, execFile with shell:false and hard timeouts. Paths are clipped
 * so the whole snapshot response stays under the 2KB budget.
 */
import { execFile } from 'node:child_process'
import { basename } from 'node:path'
import { boundedMap } from 'dsh-shared'

type GitState = 'ok' | 'no-cwd' | 'not-repo' | 'error'

interface GitFile {
  path: string
  status: string
}

interface GitCounts {
  modified: number
  added: number
  deleted: number
  untracked: number
  staged: number
  unstaged: number
  total: number
}

interface GitCommit {
  hash: string
  time: number
  subject: string
}

interface GitSnapshot {
  root: string
  repo: string
  branch: string | null
  upstream: string | null
  detached: boolean
  ahead: number
  behind: number
  counts: GitCounts
  files: GitFile[]
  lastCommit: GitCommit | null
}

interface GitResult {
  git: GitSnapshot | null
  gitState: GitState
}

const GIT_TTL_MS = 3000
const MAX_ENTRIES = 32
const MAX_FILES = 8
const STATUS_TIMEOUT_MS = 1500
const ROOT_TIMEOUT_MS = 1000
const LOG_TIMEOUT_MS = 1000
const LOG_MAX_BUFFER = 64 * 1024

interface CacheEntry {
  at: number
  value: GitResult
}

interface ParseState {
  branch: string | null
  upstream: string | null
  detached: boolean
  ahead: number
  behind: number
  counts: GitCounts
  files: GitFile[]
}

function emptyCounts(): GitCounts {
  return { modified: 0, added: 0, deleted: 0, untracked: 0, staged: 0, unstaged: 0, total: 0 }
}

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, Math.max(0, max - 3)) + '...' : value
}

type GitExec = (args: string[], timeout: number, maxBuffer?: number) => Promise<string>

interface GitCollectorOptions {
  exec?: GitExec
  now?: () => number
}

function execGit(args: string[], timeout: number, maxBuffer: number = 256 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      { timeout, maxBuffer, shell: false, windowsHide: true, encoding: 'utf8' },
      (error, stdout) => {
        if (error) reject(error)
        else resolve(String(stdout))
      },
    )
  })
}

function classifyGitError(error: unknown): 'not-repo' | 'error' {
  if (error === null || typeof error !== 'object') return 'error'
  const err = error as { killed?: unknown; message?: string; stderr?: string }
  if (err.killed === true) return 'error'
  const text = ((err.message ?? '') + ' ' + (err.stderr ?? '')).toLowerCase()
  if (text.includes('not a git repository') || text.includes('not a working tree')) return 'not-repo'
  return 'error'
}

function classifyEntry(x: string, y: string): 'added' | 'deleted' | 'modified' {
  if (x === 'D' || y === 'D') return 'deleted'
  if (x === 'A') return 'added'
  return 'modified'
}

function badgeOf(x: string, y: string): string {
  if (x === 'D' || y === 'D') return 'D'
  if (x === 'A') return 'A'
  if (x === 'R') return 'R'
  if (x === 'C') return 'C'
  return 'M'
}

function addFile(state: ParseState, pathRaw: string, status: string): void {
  if (state.files.length >= MAX_FILES) return
  state.files.push({ path: clip(pathRaw, 72), status })
}

function addTrackedEntry(state: ParseState, xy: string, pathRaw: string): void {
  const x = xy[0] ?? '.'
  const y = xy[1] ?? '.'
  if (x === '.' && y === '.') return
  if (x !== '.') state.counts.staged += 1
  if (y !== '.') state.counts.unstaged += 1
  state.counts[classifyEntry(x, y)] += 1
  state.counts.total += 1
  addFile(state, pathRaw, badgeOf(x, y))
}

function parseBranchLine(state: ParseState, line: string): void {
  if (line.startsWith('# branch.oid ')) return
  if (line.startsWith('# branch.head ')) {
    const head = line.slice('# branch.head '.length).trim()
    if (head === '(detached)') state.detached = true
    else state.branch = clip(head, 48)
    return
  }
  if (line.startsWith('# branch.upstream ')) {
    const upstream = line.slice('# branch.upstream '.length).trim()
    state.upstream = upstream === '' ? null : clip(upstream, 64)
    return
  }
  if (line.startsWith('# branch.ab ')) {
    const match = /^# branch\.ab \+(\d+) -(\d+)/.exec(line)
    if (match) {
      state.ahead = Number(match[1])
      state.behind = Number(match[2])
    }
  }
}

function entryOfLine(line: string): { xy: string; path: string } | null {
  if (line.startsWith('1 ')) {
    const tokens = line.split(' ')
    return { xy: tokens[1] ?? '..', path: tokens.slice(8).join(' ') }
  }
  if (line.startsWith('2 ')) {
    const main = line.split('\t')[0] ?? ''
    const tokens = main.split(' ')
    return { xy: tokens[1] ?? '..', path: tokens.slice(9).join(' ') }
  }
  if (line.startsWith('u ')) {
    const tokens = line.split(' ')
    return { xy: tokens[1] ?? '..', path: tokens.slice(10).join(' ') }
  }
  return null
}

function parseLine(state: ParseState, line: string): void {
  if (line.startsWith('#')) {
    parseBranchLine(state, line)
    return
  }
  if (line.startsWith('? ')) {
    state.counts.untracked += 1
    state.counts.total += 1
    addFile(state, line.slice(2), 'U')
    return
  }
  const entry = entryOfLine(line)
  if (entry !== null) addTrackedEntry(state, entry.xy, entry.path)
}

function parsePorcelain(output: string): ParseState {
  const state: ParseState = {
    branch: null,
    upstream: null,
    detached: false,
    ahead: 0,
    behind: 0,
    counts: emptyCounts(),
    files: [],
  }
  for (const line of output.split('\n')) {
    if (line !== '') parseLine(state, line)
  }
  return state
}

function parseLastCommit(output: string): GitCommit | null {
  const parts = output.split('\0')
  if (parts.length < 3) return null
  const hash = (parts[0] ?? '').trim()
  const seconds = Number((parts[1] ?? '').trim())
  const subject = parts
    .slice(2)
    .join('\0')
    .replace(/\r?\n$/, '')
  if (hash === '' || !Number.isFinite(seconds) || seconds < 0) return null
  return { hash: clip(hash, 16), time: Math.round(seconds * 1000), subject: clip(subject, 80) }
}

async function readLastCommit(cwd: string, exec: GitExec): Promise<GitCommit | null> {
  try {
    const out = await exec(['-C', cwd, 'log', '-1', '--format=%h%x00%ct%x00%s'], LOG_TIMEOUT_MS, LOG_MAX_BUFFER)
    return parseLastCommit(out)
  } catch {
    return null
  }
}

async function collectUncached(cwd: string, exec: GitExec): Promise<GitResult> {
  let root: string
  try {
    root = (await exec(['-C', cwd, 'rev-parse', '--show-toplevel'], ROOT_TIMEOUT_MS)).trim()
  } catch (error) {
    return { git: null, gitState: classifyGitError(error) }
  }
  if (root === '') return { git: null, gitState: 'error' }
  let statusOut: string
  try {
    statusOut = await exec(
      ['-C', cwd, 'status', '--porcelain=v2', '--branch', '--untracked-files=normal'],
      STATUS_TIMEOUT_MS,
    )
  } catch (error) {
    return { git: null, gitState: classifyGitError(error) }
  }
  const parsed = parsePorcelain(statusOut)
  const lastCommit = await readLastCommit(cwd, exec)
  return {
    git: {
      root: clip(root, 100),
      repo: clip(basename(root), 48),
      branch: parsed.branch,
      upstream: parsed.upstream,
      detached: parsed.detached,
      ahead: parsed.ahead,
      behind: parsed.behind,
      counts: parsed.counts,
      files: parsed.files,
      lastCommit,
    },
    gitState: 'ok',
  }
}

export class GitCollector {
  private readonly cache = boundedMap<string, CacheEntry>({ maxSize: MAX_ENTRIES })
  private readonly inflight = boundedMap<string, Promise<GitResult>>({ maxSize: MAX_ENTRIES })
  private readonly exec: GitExec
  private readonly now: () => number

  constructor(options: GitCollectorOptions = {}) {
    this.exec = options.exec ?? execGit
    this.now = options.now ?? Date.now
  }

  async collect(cwd: string | null): Promise<GitResult> {
    if (cwd === null || cwd === '') return { git: null, gitState: 'no-cwd' }
    const nowMs = this.now()
    const cached = this.cache.get(cwd)
    if (cached !== undefined && nowMs - cached.at < GIT_TTL_MS) return cached.value
    const pending = this.inflight.get(cwd)
    if (pending !== undefined) return pending
    const run = collectUncached(cwd, this.exec)
      .catch((): GitResult => ({ git: null, gitState: 'error' }))
      .then((value) => {
        this.cache.set(cwd, { at: this.now(), value })
        return value
      })
      .finally(() => {
        this.inflight.delete(cwd)
      })
    this.inflight.set(cwd, run)
    return run
  }
}
