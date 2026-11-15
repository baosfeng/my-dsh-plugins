/**
 * dsh-my-memory — host half (TypeScript 源码)。
 *
 * 全局/项目两级记忆（issue #38）+ 渐进式索引记忆（issue #78）：
 *  - 持久化：全局 `$DSH_HOME/memory.json` + 项目 `$DSH_HOME/memory/projects/<项目 id>.json`
 *    （issue #108：项目记忆集中存 $DSH_HOME，按项目根路径 hash 分文件，项目目录不再产生
 *    `.dsh/`；项目根按 cwd 向上找 .git 定位；首次访问自动迁移旧 `<项目根>/.dsh/memory.json`
 *    数据到新位置，记忆不丢失），原子写（tmp+rename）+ 防抖（300ms 合并写盘），
 *    启动时 load() 恢复缓存；
 *  - 结构化索引（issue #78）：条目带 category / source / confidence / updatedAt /
 *    relatedIds / history / status 元数据，旧数据读取时自动回退默认值（不丢不崩）；
 *    同主题渐进合并（置信度提升 / 内容更新 / 矛盾标记）、长期未用降权、智能注入
 *    （相关性 + 时效性 + 置信度评分，替代简单 top-N）——见 lib/memory-scoring.js；
 *  - 工具：`memory_query`（只读）、`memory_save`（写——经 `tools/pre-execute` 确认门
 *    触发 DSH 原生审批，用户确认后才写入，绝不静默变更）；
 *  - 写操作 API：`POST /my-memory/api/memory`（add/update/delete）强制
 *    `confirmed: true`——记忆绝不静默变更；
 *  - Client：官方 slots 设置页签（全局/项目分区 + 分类/置信度/来源/演进展示 +
 *    自定义确认 UI：删除红色、保存绿色）。
 */
import { createAgentMemorySection } from './agent-memory/prompt.js'
import { createLlmCompressor } from './agent-memory/compress-llm.js'
import type { LlmStreamLike } from './agent-memory/compress-llm.js'
import { createAgentMemoryCatalog } from './agent-memory/catalog.js'
import type { AgentMemoryCatalog } from './agent-memory/catalog.js'
import { createAgentMemoryRuntime, registerAgentMemoryTools } from './agent-memory/tools.js'
import type { AgentMemoryRuntime } from './agent-memory/tools.js'
import { createAgentMemoryRouteDeps } from './agent-memory/route.js'
import { createApiHandler } from './api-route.js'
import { createTrustFence } from 'dsh-shared'
import { DEFAULT_MAX_ENTRY_LENGTH } from './memory-text.js'
import { createMemorySection } from './prompt.js'
import { createPromptsSection } from './prompts.js'
import { createPromptsStore, promptsFile } from './prompts-store.js'
import { createStore, globalMemoryFile, migrateProjectMemory, projectIdOf, resolveProjectMemory } from './store.js'
import { findProjectRoot } from 'dsh-shared'
import { createMemoryQueryTool } from './tool.js'
import { registerMemoryWriteTools } from './write-tools.js'
import { saveApprovalOf } from './save-policy.js'
import type { SaveApproval } from './save-policy.js'
import type { DshContext, LoggerService } from './types.js'

export const name = 'dsh-my-memory'

export const inject = ['systemPrompt', 'tools', 'webServer', 'sessions']

/** 插件配置接口。 */
export interface MemoryConfig {
  /** 最大条目长度（默认 50）。 */
  maxEntryLength?: number
  /** 最大注入条目数（默认 5）。 */
  maxItems?: number
  /** 单条描述最大长度（默认 200）。 */
  maxDescLength?: number
  /** 降权阈值（毫秒，默认 90 天）。 */
  decayMs?: number
  /** 恒定（pinned）条目的独立注入名额（默认 3；issue #518）。 */
  pinnedMaxItems?: number
  /** 主动提议开关（默认关闭）。 */
  proactivePropose?: boolean
  /** 保存确认策略（'auto' | 'always' | 'never'，默认 'auto'；issue #208）。 */
  saveApproval?: SaveApproval
  /** 全局提示词条目上限（默认 20，issue #465）。 */
  maxPromptItems?: number
  /** 单条提示词正文上限（字符，默认 1000，超出截断 + warn；issue #465）。 */
  maxPromptLength?: number
  /** agent 记忆开关（默认开启；issue #502）。 */
  agentMemory?: {
    enabled?: boolean
    archiveDays?: number
    /** 写入时是否用 LLM 压缩长条目（默认开；失败按原文写）。 */
    compress?: boolean
    /** 压缩阈值（字符，默认 60）。 */
    compressMinChars?: number
  }
}

/** maxEntryLength 配置（issue #105 精简引导）；非法值回落默认 50。 */
function maxEntryLengthOf(config: MemoryConfig | undefined): number {
  return Number.isInteger(config?.maxEntryLength) && config!.maxEntryLength! > 0
    ? config!.maxEntryLength!
    : DEFAULT_MAX_ENTRY_LENGTH
}

/** 全局 + 项目（按 cwd 懒创建并缓存；首次访问自动迁移旧集中前文件）stores。 */
function createMemoryStores() {
  const globalStore = createStore({ file: globalMemoryFile() })
  const projectStores = new Map<string, ReturnType<typeof createStore>>()
  const getProjectStore = async (cwd: string) => {
    const { file, legacyFile } = await resolveProjectMemory(cwd)
    let store = projectStores.get(file)
    if (store === undefined) {
      await migrateProjectMemory({ file, legacyFile })
      store = createStore({ file })
      await store.load()
      projectStores.set(file, store)
    }
    return store
  }
  return { globalStore, projectStores, getProjectStore }
}

export function apply(ctx: DshContext, config: MemoryConfig): void {
  const { globalStore, projectStores, getProjectStore } = createMemoryStores()
  // 全局提示词（issue #465）：**独立文件 + 独立 store**，与记忆不共享任何结构。
  // 种子迁移发生在 store 首次读之前（见 prompts-store.ts 的顺序约束）。
  const promptsStore = createPromptsStore({
    file: promptsFile(),
    logger: ctx.logger,
    maxItems: config?.maxPromptItems,
    maxLength: config?.maxPromptLength,
  })

  const loadPromise = globalStore.load().catch(() => {})

  ctx.effect(() => {
    void loadPromise
    return () => {
      Promise.all([globalStore.flush(), promptsStore.flush()]).catch(() => {})
      ;[...projectStores.values()].forEach((store) => store.flush().catch(() => {}))
      promptsStore.dispose()
    }
  }, 'dsh-my-memory: store lifecycle')

  // ── 系统提示词注入（每次组装求值，记忆变更即时生效）────────────────
  ctx.effect(
    () =>
      ctx.systemPrompt?.section(
        createMemorySection(globalStore, {
          maxItems: config?.maxItems,
          maxDescLength: config?.maxDescLength,
          decayMs: config?.decayMs,
          pinnedMaxItems: config?.pinnedMaxItems,
          logger: ctx.logger,
        }),
      ),
    'dsh-my-memory: system prompt section',
  )

  registerPromptsSection(ctx, promptsStore, config)

  // ── agent 记忆（issue #502）：第四套独立体系，零常驻注入 ──────────────
  // runtime（index + store）全进程只建一份：工具与面板路由共用，避免两份
  // index 缓存各自整份落盘导致 lost update（恢复/归档标记被回滚）。
  // 目录（catalog）与 store 互相依赖：目录读 store.entries()，store 写完后回调
  // 目录重建。用「先声明、后赋值 + 闭包延迟求值」打破循环。
  let agentMemoryCatalog: AgentMemoryCatalog | undefined
  const agentMemoryRuntime = createAgentMemoryRuntime({
    logger: ctx.logger,
    onChange: () => {
      void agentMemoryCatalog?.refresh()
    },
  })
  agentMemoryCatalog = createAgentMemoryCatalog(() => agentMemoryRuntime.store.entries())
  // 启动时同步装载一次：宿主首轮组装就要目录，异步等不及。
  agentMemoryCatalog.prime()
  registerAgentMemory(ctx, config, agentMemoryRuntime, agentMemoryCatalog)

  // ── memory_query 只读工具 ─────────────────────────────────────────────
  ctx.effect(
    () => ctx.tools?.register(createMemoryQueryTool({ globalStore, getProjectStore })),
    'dsh-my-memory: memory_query tool',
  )

  // ── 记忆写工具（save/delete）+ 用户确认门（#107/#192，#208 起策略感知）──
  // 门按会话审批策略 + saveApproval 决定确认/免确认放行/明确拒绝——绝不静默变更。
  registerMemoryWriteTools(ctx, { globalStore, getProjectStore, config })

  registerMemoryApi(ctx, { globalStore, getProjectStore, promptsStore, config, agentMemoryRuntime })
  registerMemoryStatusQuery(ctx, globalStore, projectStores, { config })
}

/**
 * 注册全局提示词 section（issue #465）：单 section、固定字面量名、排位在宿主固定段之后
 * （缓存前缀纪律见 section-orders.ts）。
 *
 * provider 读内存态 → 保存后**下一轮组装即生效**，无需重注册/重启。
 * section 名是幂等键：重复注册宿主会抛错，而抛错会打断整个 apply →
 * 这里必须 try/catch 降级（丢提示词注入，绝不拖垮记忆能力）。
 */
function registerPromptsSection(
  ctx: DshContext,
  promptsStore: ReturnType<typeof createPromptsStore>,
  config: MemoryConfig,
): void {
  ctx.effect(() => {
    try {
      return ctx.systemPrompt?.section(
        createPromptsSection(promptsStore, {
          maxItems: Number.isInteger(config?.maxPromptItems) ? config.maxPromptItems : undefined,
          maxLength: Number.isInteger(config?.maxPromptLength) ? config.maxPromptLength : undefined,
          logger: ctx.logger,
        }),
      )
    } catch (error) {
      ctx.logger?.warn(
        `[dsh-my-memory] 全局提示词 section 注册失败（已降级：提示词不注入，记忆能力不受影响）：${String(error)}`,
      )
      return () => {}
    }
  }, 'dsh-my-memory: prompts system prompt section')
}

/** 注册写操作 API（/my-memory/api，需用户同意标记）。 */
function registerMemoryApi(
  ctx: DshContext,
  deps: {
    globalStore: ReturnType<typeof createStore>
    getProjectStore: (cwd: string) => Promise<ReturnType<typeof createStore>>
    promptsStore: ReturnType<typeof createPromptsStore>
    config: MemoryConfig
    agentMemoryRuntime: AgentMemoryRuntime
  },
): void {
  const fence = createTrustFence(ctx) as (request: unknown) => boolean
  const apiHandler = createApiHandler({
    globalStore: deps.globalStore,
    getProjectStore: deps.getProjectStore,
    promptsStore: deps.promptsStore,
    fence,
    sessions: ctx.sessions,
    logger: ctx.logger,
    config: { ...deps.config, maxEntryLength: maxEntryLengthOf(deps.config) },
    agentMemoryDeps: createAgentMemoryRouteDeps({
      logger: ctx.logger,
      enabled: deps.config?.agentMemory?.enabled,
      runtime: deps.agentMemoryRuntime,
    }),
  })
  ctx.effect(
    () => ctx.webServer?.register({ kind: 'prefix', path: '/my-memory/api', handler: apiHandler }),
    'dsh-my-memory: /my-memory/api routes',
  )
}

/**
 * 注册 agent 记忆（issue #502）：一段固定说明 + 4 个工具。
 *
 * **零常驻注入**——说明段只含规则，不含任何记忆正文；正文只在 agent 主动
 * memory_read 时才进入上下文，不命中则一分 token 都不花。与全局记忆的
 * 「固定 top-5 注入」是相反策略，也正是本体系存在的理由。
 */
function registerAgentMemory(
  ctx: DshContext,
  config: MemoryConfig,
  runtime: AgentMemoryRuntime,
  catalog: AgentMemoryCatalog,
): void {
  // 关闭整块能力时**连说明段也不注册**：否则 agent 会被告知有一套它根本
  // 调不到的工具（section 在、工具不在），比没有这段更糟。
  if (config?.agentMemory?.enabled === false) return

  ctx.effect(() => {
    try {
      return ctx.systemPrompt?.section(createAgentMemorySection(catalog))
    } catch (error) {
      ctx.logger?.warn(`[dsh-my-memory] agent 记忆说明段注册失败（已降级）：${String(error)}`)
      return () => {}
    }
  }, 'dsh-my-memory: agent memory prompt section')

  ctx.effect(
    () =>
      registerAgentMemoryTools(ctx, {
        config: config?.agentMemory,
        resolveProjectPrefix: async (cwd: string) => `projects/${projectIdOf(await findProjectRoot(cwd || '.'))}/`,
        runtime,
        // 压缩只作用于 agent 记忆（模型自己维护、条目长、目录有硬预算）：
        // 走当前会话的模型路由，任何失败都按原文写。
        // 默认**不压缩**：条目平均 63 字、目录预算 20KB，没必要为了省 token
        // 牺牲信息；需要时配置 agentMemory.compress: true 才启用。
        compress:
          config?.agentMemory?.compress === true
            ? createLlmCompressor({ llm: () => ctx.get<LlmStreamLike>('llm') })
            : undefined,
        compressMinChars: config?.agentMemory?.compressMinChars,
      }),
    'dsh-my-memory: agent memory tools',
  )
}

/** 插件状态查询（#155 聚合层）：返回全局/项目记忆条目数 + 启动日志。 */
function registerMemoryStatusQuery(
  ctx: DshContext,
  globalStore: ReturnType<typeof createStore>,
  projectStores: Map<string, ReturnType<typeof createStore>>,
  startup: { config: MemoryConfig },
) {
  ctx.on('plugin:status-query', ({ plugin }: { plugin: string }) => {
    if (plugin !== 'dsh-my-memory') return undefined
    const globalCount = globalStore.state?.items?.length ?? 0
    const projectCount = [...projectStores.values()].reduce((n, s) => n + (s.state?.items?.length ?? 0), 0)
    return {
      ok: true,
      value: {
        plugin: 'dsh-my-memory',
        config: { keys: ['maxEntryLength', 'saveApproval'] },
        running: true,
        stats: { globalEntries: globalCount, projectEntries: projectCount },
        lastActions: [],
      },
    }
  })
  logStartup(ctx.logger, startup.config)
}

/** 启动日志（issue #155）：统一 [dsh-my-memory] 前缀 + 关键配置摘要。 */
function logStartup(logger: LoggerService | undefined, config: MemoryConfig) {
  logger?.info(
    `[dsh-my-memory] 记忆插件已启用（maxEntryLength=${maxEntryLengthOf(config)}，saveApproval=${saveApprovalOf(config)}）`,
  )
}
