/**
 * dsh-my-memory — system-prompt injection (TypeScript 源码)。
 *
 * Registers one section (`dsh-my-memory`, 排位见 section-orders.ts —— 易变内容
 * 一律排在宿主的固定段之后，避免破坏 system prompt 的缓存前缀) whose text is a
 * provider evaluated at every prompt assembly: it reads the GLOBAL memory cache
 * and injects **每一条**（全量，不评分、不按条数截断），单条按 `maxDescLength`
 * 取概要——概要优先保留完整首句、绝不在句子中间切断（issue #105）。
 *
 * 为什么是全量：记忆条目由用户显式确认写入，一条「禁止创建 goal 任务」
 * 不会因为 44 天没更新就失效——曾经的相关性 + 时效性 top-N 与「恒定」独立
 * 通道都在解决同一个问题（硬约束被分数挤掉），全量注入让问题从根上消失；
 * 省 token 的事交给单条摘要（默认 200 字）与 agent 侧的 `memory_query`。
 *
 * 空记忆渲染空 section（被 prompt 渲染器丢弃）——没存记忆时一分 token 不花。
 * 文本按会话在首次组装时取一次快照：记忆修改不再向进行中的会话追加 system
 * 更新，新建会话才读取新记忆（`freezeBySession`）。
 */
import { DEFAULT_MAX_DESC_LENGTH, summarizeDesc, summarizeForInjection } from './memory-text.js'
import type { MemoryItem, StoreInstance } from './memory-types.js'
import { MEMORY_SECTION_ORDER, replacementNoticeOf } from './section-orders.js'
import { freezeBySession, type SessionContextLike } from './session-snapshot.js'

/** 插件配置接口（prompt 相关）。 */
export interface PromptConfig {
  /** 单条描述最大长度（默认 200）。 */
  maxDescLength?: number
}

/**
 * Truncate one desc to the length cap, preferring the full first sentence
 * (semantic truncation — never cuts mid-sentence when a sentence boundary
 * fits; issue #105). Kept as the historical export name for callers/tests;
 * the implementation now lives in memory-text.js.
 */
export function truncateDesc(desc: unknown, maxLength: number): string {
  return summarizeDesc(desc, maxLength)
}

/** Render the injected section text for the global memories（全量，按列表顺序）。
 *
 *  只给结论：剥掉解释性括号 + 取首句 + 限长（完整正文仍存在存储里，
 *  要细节时用 `memory_query`）。没有条目时返回空串——宿主据此丢弃整段。
 */
export function renderMemorySection(items: MemoryItem[], { maxDescLength }: { maxDescLength: number }): string {
  const lines = (Array.isArray(items) ? items : [])
    .filter((item) => item !== null && typeof item === 'object' && typeof item.desc === 'string' && item.desc !== '')
    .map((item) => `- ${summarizeForInjection(item.desc, maxDescLength)}`)
  if (lines.length === 0) return ''
  // 标题即说明：不再写「以下是你需要始终携带…」这类前言，省下的预算留给条目。
  return `## 用户记忆（全局 · dsh-my-memory）\n${lines.join('\n')}`
}

/** 正整数取值（非法/缺省回退 fallback）。 */
function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback
}

/** Build the system-prompt section registration for a global store. */
export function createMemorySection(
  globalStore: StoreInstance,
  config: PromptConfig | undefined,
): {
  name: string
  order: number
  text: (context?: SessionContextLike) => string
  interpolate: false
  replacement: string
} {
  const maxDescLength = positiveInt(config?.maxDescLength, DEFAULT_MAX_DESC_LENGTH)
  return {
    name: 'dsh-my-memory',
    order: MEMORY_SECTION_ORDER,
    replacement: replacementNoticeOf('dsh-my-memory'),
    // 记忆正文是用户数据，绝不能被宿主的 {{变量}} 解析器当成模板：
    // 一条含 {{...}} 的记忆曾让整个 prompt 组装抛错、所有回合失败。
    interpolate: false,
    text: freezeBySession(() => renderMemorySection(globalStore.list(), { maxDescLength }), {
      persist: 'global-memory',
    }),
  }
}
