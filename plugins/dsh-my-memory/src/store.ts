/**
 * dsh-my-memory — global memory storage (TypeScript 源码)。
 *
 *  - global: $DSH_HOME/memory.json (fallback ~/.dsh/memory.json)
 *
 * 项目级记忆（原 $DSH_HOME/memory/projects/<projectId>.json）已整体移除：
 * 它既不进系统提示词（只能靠 memory_query 手动查），又与「agent 记忆」的
 * 项目分层重复，留着只会让 agent 在两套「项目记忆」之间选错。项目层面
 * 该记的东西归 agent 记忆的 projects/<id>/（见 agent-memory/paths.ts）；
 * 这里只保留 `projectIdOf` 作为两边共用的项目目录 id 算法。
 *
 * File shape:
 *   { "items": [ { "id", "desc", "createdAt", "updatedAt",
 *                  "category", "source", "confidence", "relatedIds",
 *                  "history", "status" } ] }
 * The metadata fields are the issue #78 structured index; legacy files
 * without them normalize back to defaults (category=fact, confidence=1,
 * empty source/history — see lib/memory-scoring.js withDefaults) and are
 * preserved verbatim on the next write.
 *
 * Writes are debounced (multiple mutations within the window coalesce into
 * one disk write) and atomic (tmp + rename). Reads are defensive:
 * missing/corrupt files degrade to an empty list. The store keeps an
 * in-memory cache so the system-prompt section and the query tool read
 * without touching disk; load() restores the cache at startup (restart
 * recovery).
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { atomicWriteJson, createWriteScheduler } from 'dsh-shared'
import { homedir } from 'node:os'
import { join, normalize, resolve } from 'node:path'
import { mergeCandidate, withDefaults } from './memory-scoring.js'
import type { MemoryItem, MemoryStore, StoreInstance } from './memory-types.js'

export type { MemoryItem, MemoryStore, StoreInstance }

/** The DSH home directory: $DSH_HOME, or ~/.dsh when unset (shared by every
 *  store: global memory、全局提示词、agent 记忆). */
export function dshHome(): string {
  const home = process.env.DSH_HOME
  if (typeof home === 'string' && home !== '') return home
  return join(homedir(), '.dsh')
}

/** Global memory file: $DSH_HOME/memory.json (fallback ~/.dsh/memory.json). */
export function globalMemoryFile(): string {
  return `${dshHome()}/memory.json`
}

/**
 * Stable project id for a project root: sha256 of the normalized absolute
 * root path, first 12 hex chars. Deterministic across machines/sessions,
 * unique enough for per-project isolation, and safe as a filename on every
 * platform. 唯一消费者是 agent 记忆的项目子目录（projects/<id>/）。
 */
export function projectIdOf(root: string): string {
  const normalized = normalize(resolve(root))
  return createHash('sha256').update(normalized).digest('hex').slice(0, 12)
}

/** Read one file through a normalizer (missing/corrupt → empty items). */
async function readNormalizedFile<T>(
  file: string,
  normalize: (raw: unknown) => { items: T[] } | Promise<{ items: T[] }>,
): Promise<{ items: T[] }> {
  try {
    const raw = await readFile(file, 'utf8')
    const parsed = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object') return await normalize(parsed)
  } catch {
    // first run or unreadable file: empty document
  }
  return { items: [] }
}

/** Read one memory file (missing/corrupt → empty document). */
export async function readMemoryFile(
  file: string,
  normalizeFn: (memory: unknown) => MemoryStore | Promise<MemoryStore> = normalizeMemory,
): Promise<MemoryStore> {
  return readNormalizedFile(file, normalizeFn)
}

/** Keep only well-formed items; anything else is ignored defensively.
 *  Legacy items (no category/source/confidence) get the issue #78 metadata
 *  defaults via withDefaults — old data is never dropped, just upgraded. */
export function normalizeMemory(memory: unknown): MemoryStore {
  const items = Array.isArray((memory as Record<string, unknown>)?.items)
    ? (memory as Record<string, unknown[]>).items
    : []
  return {
    items: items.filter((item) => isMemoryItem(item)).map((item) => withDefaults(item)),
  }
}

/** One well-formed memory item (id + desc required, timestamps numeric;
 *  issue #78 metadata fields are optional — legacy data upgrades later). */
function isMemoryItem(item: unknown): item is MemoryItem {
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof (item as Record<string, unknown>).id === 'string' &&
    (item as Record<string, string>).id !== '' &&
    typeof (item as Record<string, unknown>).desc === 'string' &&
    (item as Record<string, string>).desc !== '' &&
    typeof (item as Record<string, unknown>).createdAt === 'number' &&
    typeof (item as Record<string, unknown>).updatedAt === 'number'
  )
}

const PREFIX = '[dsh-my-memory]' // 护栏 warn 用
/** 快照字节上限（issue #198）：单条 ≤ 数百字节、条目数无上限 → 4MB 保守上界；
 *  超限由 shared 护栏拒绝写入 + 计数（`atomicWriteStats().rejected`），不再无界放大。 */
const MEMORY_MAX_BYTES = 4 * 1024 * 1024

/** 原子写快照（shared 原语：紧凑 JSON + 建目录 + 字节上限 + 计数）；false = 被拦或 IO 失败。
 *  导出供提示词 store（issue #465）复用同一原子写内核——同节奏、同护栏、同计数。 */
export async function atomicWrite(file: string, data: unknown): Promise<boolean> {
  // 节奏由 createWriteScheduler 单一控制 → 原语关节流（双护栏会拦掉正常节奏）
  return atomicWriteJson(file, data, undefined, PREFIX, { minIntervalMs: 0, maxBytes: MEMORY_MAX_BYTES })
}

/** Item timestamp for sorting: updatedAt, falling back to createdAt. */
function tsOf(item: { updatedAt?: unknown; createdAt?: unknown }): number {
  if (Number.isFinite(item?.updatedAt)) return item.updatedAt as number
  return Number.isFinite(item?.createdAt) ? (item.createdAt as number) : 0
}

/** Shared debounced-store core (pre-migration createGenericStore): in-memory
 *  cache + idempotent startup restore + debounced atomic writes, reused by the
 *  memory store and the global-prompt store (issue #465) so every store shares
 *  one write path (debounce + atomic write + byte cap).
 *  `sortBy` only shapes list(); default = newest-updatedAt-first. */
export function createDebouncedStore<T extends { id: string; createdAt?: number; updatedAt?: number }>(
  file: string,
  debounceMs: number,
  normalize: (raw: unknown) => { items: T[] } | Promise<{ items: T[] }>,
  sortBy: (a: T, b: T) => number = (a, b) => tsOf(b) - tsOf(a),
): {
  state: { items: T[] }
  load(): Promise<void>
  flush(): Promise<void>
  list(): T[]
  dispose(): void
  push(item: T): void
  scheduleWrite(): void
  removeById(id: string): Promise<boolean>
} {
  const state = {
    items: [] as T[],
    ready: Promise.resolve(),
  }
  const scheduler = createWriteScheduler({
    debounceMs,
    minIntervalMs: 1000,
    prefix: PREFIX,
    write: () => writeMemoryFile(file, { items: state.items }),
  })
  state.ready = readNormalizedFile(file, normalize).then((document) => {
    state.items = document.items
  })

  /** Restore the cache from disk exactly once (idempotent): every caller reuses
   *  the same promise, so a late load() can never overwrite in-memory mutations
   *  that have not been flushed yet (pre-migration ready semantics). */
  function load(): Promise<void> {
    return state.ready
  }

  function scheduleWrite(): void {
    scheduler.schedule()
  }

  async function flush(): Promise<void> {
    await state.ready
    // flush = 强写一次（保持"await flush() 之后状态必在盘上"的调用方语义）
    await scheduler.flush()
  }

  function list(): T[] {
    return state.items.slice().sort(sortBy)
  }

  function dispose(): void {
    void scheduler.drain() // 把挂起/在飞的写推到结束（不阻塞调用方）
  }

  function push(item: T): void {
    state.items.push(item)
    scheduleWrite()
  }

  async function removeById(id: string): Promise<boolean> {
    await state.ready
    const index = state.items.findIndex((item) => item.id === id)
    if (index === -1) return false
    state.items.splice(index, 1)
    scheduleWrite()
    return true
  }

  return { state, load, flush, list, dispose, push, scheduleWrite, removeById }
}

/**
 * Create a debounced, atomic file-backed store for one memory scope.
 * @param options.file The JSON file path.
 * @param options.debounceMs Write coalescing window (default 300ms).
 */
export function createStore(options: { file: string; debounceMs?: number }): StoreInstance {
  const { file, debounceMs = 300 } = options
  const core = createDebouncedStore<MemoryItem>(file, debounceMs, normalizeMemory)

  async function add(
    item: string | (Partial<MemoryItem> & { desc: string }),
    now: number = Date.now(),
  ): Promise<MemoryItem> {
    await core.load()
    const baseItem = typeof item === 'string' ? { desc: item } : item
    const newItem: MemoryItem = {
      ...withDefaults(baseItem, now),
      id: `mem-${now}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
    }
    core.push(newItem)
    return newItem
  }

  async function update(
    id: string,
    changes: string | Partial<MemoryItem>,
    now: number = Date.now(),
  ): Promise<MemoryItem | null> {
    await core.load()
    const index = core.state.items.findIndex((item) => item.id === id)
    if (index === -1) return null
    const changesObj = typeof changes === 'string' ? { desc: changes } : changes
    const updated = { ...core.state.items[index], ...changesObj, updatedAt: now }
    core.state.items[index] = updated
    core.scheduleWrite()
    return updated
  }

  async function mergeAdd(entry: unknown, now: number = Date.now()): Promise<{ item: unknown; outcome: string }> {
    await core.load()
    const { items, outcome } = mergeCandidate(core.state.items, entry as Partial<MemoryItem>, now)
    core.state.items = items
    core.scheduleWrite()
    return { item: items[items.length - 1], outcome }
  }

  return {
    state: core.state,
    load: core.load,
    flush: core.flush,
    dispose: core.dispose,
    list: core.list,
    add,
    mergeAdd,
    update,
    remove: core.removeById,
  }
}

/**
 * Write one memory file (atomic).
 */
async function writeMemoryFile(file: string, data: { items: unknown[] }): Promise<boolean> {
  return atomicWrite(file, data)
}
