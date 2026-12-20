/**
 * dsh-my-memory — host half (TypeScript 源码)。
 *
 * 全局记忆（issue #38）+ 渐进式索引记忆（issue #78）：
 *  - 持久化：全局 `$DSH_HOME/memory.json`，原子写（tmp+rename）+ 防抖
 *    （300ms 合并写盘），启动时 load() 恢复缓存。项目级记忆（原
 *    `$DSH_HOME/memory/projects/<id>.json`）已整体移除——项目层该记的东西
 *    归 agent 记忆的 `projects/<id>/`，它在会话开始时注入、有独立工具；
 *  - 结构化索引（issue #78）：条目带 category / source / confidence / updatedAt /
 *    relatedIds / history / status 元数据，旧数据读取时自动回退默认值（不丢不崩）；
 *    同主题渐进合并（置信度提升 / 内容更新 / 矛盾标记）——见 lib/memory-scoring.js；
 *    注入侧在会话开始时把全局记忆**全量注入**（不评分、不截条数），见 prompt.ts；
 *  - 工具：`memory_query`（只读）、`memory_save`（写——经 `tools/pre-execute` 确认门
 *    触发 DSH 原生审批，用户确认后才写入，绝不静默变更）；
 *  - 写操作 API：`POST /my-memory/api/memory`（add/update/delete）强制
 *    `confirmed: true`——记忆绝不静默变更；
 *  - Client：官方 slots 设置页签（全局记忆 + 分类/置信度/来源/演进展示 +
 *    自定义确认 UI：删除红色、保存绿色）。
 */
import { createAgentMemorySection } from './agent-memory/prompt.js'
import { createLlmCompressor } from './agent-memory/compress-llm.js'
import type { LlmStreamLike } from './agent-memory/compress-llm.js'
import { createInjectView } from './agent-memory/inject-source.js'
import { createAgentMemoryRuntime, registerAgentMemoryTools } from './agent-memory/tools.js'
import type { AgentMemoryRuntime } from './agent-memory/tools.js'
import { createAgentMemoryRouteDeps } from './agent-memory/route.js'
import { createApiHandler } from './api-route.js'
import { createTrustFence } from 'dsh-shared'
import { DEFAULT_MAX_ENTRY_LENGTH } from './memory-text.js'
import { createMemorySection } from './prompt.js'
import { createPromptsSection } from './prompts.js'
import { LANGUAGE_ANCHOR_FRONT_SECTION_ORDER, LANGUAGE_ANCHOR_SECTION_ORDER } from './section-orders.js'
import {
  createLanguageAnchorSection,
  LANGUAGE_ANCHOR_BUILTIN,
  LANGUAGE_ANCHOR_FRONT_SECTION_NAME,
  LANGUAGE_ANCHOR_SECTION_NAME,
} from './language-anchor.js'
import { createPtcDeclarationSection } from './ptc-declaration.js'
import { createPromptsStore, promptsFile } from './prompts-store.js'
import { createStore, globalMemoryFile, projectIdOf } from './store.js'
import { findProjectRoot } from 'dsh-shared'
import { createMemoryQueryTool } from './tool.js'
import { registerMemoryWriteTools } from './write-tools.js'
import { saveApprovalOf } from './save-policy.js'
import type { SaveApproval } from './save-policy.js'
import type { DshContext, LoggerService, PtcRuntimeLike } from './types.js'

export const name = 'dsh-my-memory'

export const inject = ['systemPrompt', 'tools', 'webServer', 'sessions']

/** 插件配置接口。 */
export interface MemoryConfig {
  /** 最大条目长度（默认 50）。 */
  maxEntryLength?: number
  /** 单条描述最大长度（默认 200）。 */
  maxDescLength?: number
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

export async function apply(ctx: DshContext, config: MemoryConfig): Promise<void> {
  const globalStore = createStore({ file: globalMemoryFile() })
  // 全局提示词（issue #465）：**独立文件 + 独立 store**，与记忆不共享任何结构。
  // 种子迁移发生在 store 首次读之前（见 prompts-store.ts 的顺序约束）。
  const promptsStore = createPromptsStore({
    file: promptsFile(),
    logger: ctx.logger,
    maxItems: config?.maxPromptItems,
    maxLength: config?.maxPromptLength,
  })
  // 首次启动（prompts.json 不存在）要先等种子迁移与首读完成，再注册 section：
  // 否则首次系统提示词组装会在 core 创建前同步调用 list()（实测报 TypeError）。
  await promptsStore.load().catch((error) => {
    ctx.logger?.warn(`[dsh-my-memory] 全局提示词加载失败（继续运行，提示词暂缺）：${String(error)}`)
  })

  const loadPromise = globalStore.load().catch(() => {})

  ctx.effect(() => {
    void loadPromise
    return () => {
      Promise.all([globalStore.flush(), promptsStore.flush()]).catch(() => {})
      promptsStore.dispose()
    }
  }, 'dsh-my-memory: store lifecycle')

  // ── 系统提示词注入（记忆段按会话冻结：首次组装取快照，中途修改不广播）────
  ctx.effect(
    () => ctx.systemPrompt?.section(createMemorySection(globalStore, { maxDescLength: config?.maxDescLength })),
    'dsh-my-memory: system prompt section',
  )

  registerPromptsSection(ctx, promptsStore, config)

  // 语言锚点：从全局提示词 store 取 builtin:think-zh，单独排到系统提示词最末
  // （见 section-orders.ts）；上面那段通过 excludeBuiltins 让出同一条，只注入一次。
  registerLanguageAnchorSection(ctx, promptsStore, config)

  registerPtcDeclarationSection(ctx)

  // ── agent 记忆（issue #502）：第四套独立体系，正文全量注入 ────────────
  // runtime（index + store）全进程只建一份：工具与面板路由共用，避免两份
  // index 缓存各自整份落盘导致 lost update（恢复/归档标记被回滚）。
  const agentMemoryRuntime = createAgentMemoryRuntime({ logger: ctx.logger })
  registerAgentMemory(ctx, config, agentMemoryRuntime)

  // ── memory_query 只读工具 ─────────────────────────────────────────────
  ctx.effect(() => ctx.tools?.register(createMemoryQueryTool({ globalStore })), 'dsh-my-memory: memory_query tool')

  // ── 记忆写工具（save/delete）+ 用户确认门（#107/#192，#208 起策略感知）──
  // 门按会话审批策略 + saveApproval 决定确认/免确认放行/明确拒绝——绝不静默变更。
  registerMemoryWriteTools(ctx, { globalStore, config })

  registerMemoryApi(ctx, { globalStore, promptsStore, config, agentMemoryRuntime })
  registerMemoryStatusQuery(ctx, globalStore, { config })
}

/**
 * 注册 PTC 保留状态下的「重复声明自救」提示（见 ptc-declaration.ts）。
 *
 * 与下面三个记忆段不同：这段**不是用户数据**，正文恒定。它只在
 * `ptcRuntime.retainsState === true`（persistent-in-memory 或
 * vm-script + scriptPersistence）时输出正文——那时顶层 let/const/class
 * 跨调用残留，模型必须知道怎么自救；其余模式每次全新进程，注入纯属噪音。
 */
function registerPtcDeclarationSection(ctx: DshContext): void {
  // 判据读**组装时**的实时状态，不在 apply 时求值：运行时可能晚于本插件挂载。
  // 读不到 ptcRuntime（非 PTC 部署）或 retainsState 为 false（每次全新进程）时
  // provider 返回空串，渲染器丢弃空段，零字节成本。
  const section = createPtcDeclarationSection({
    retainsState: () => {
      try {
        return ctx.get<PtcRuntimeLike>('ptcRuntime')?.retainsState === true
      } catch {
        // 服务在重载窗口内可能抛出；此时按不保留处理，宁可少注入。
        return false
      }
    },
  })
  ctx.effect(() => {
    try {
      return ctx.systemPrompt?.section(section)
    } catch (error) {
      ctx.logger?.warn(`[dsh-my-memory] PTC 重复声明提示注入失败（已降级）：${String(error)}`)
      return () => {}
    }
  }, 'dsh-my-memory: ptc declaration prompt section')
}

/**
 * 注册全局提示词 section（issue #465）：单 section、固定字面量名、排位在系统提示词最前
 * （先于宿主身份段；排位理由见 section-orders.ts）。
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
          excludeBuiltins: [LANGUAGE_ANCHOR_BUILTIN],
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

/**
 * 注册语言锚点 sections：系统提示词最前（-1200）与最末（10230）各一份。
 *
 * 位置实验（1214 真实子会话，4 会话/组）：仅最末 mean reasoning 汉字占比 0.13、
 * 1/4 会话全中文；仅最前 0.34、1/4；首尾各一份 0.71、4/4（10/10 条 reasoning ≥0.5）。
 * 两份都是静态文本，不会触发每步 system 更新。
 *
 * 正文来自全局提示词 store 的 builtin:think-zh——用户照旧在设置页编辑，
 * 这里只负责换个注入位置；同一份正文由全局提示词段通过 excludeBuiltins 让出，
 * 锚点段前后各出现一次。注册失败降级为不注入，不影响其他能力。
 */
function registerLanguageAnchorSection(
  ctx: DshContext,
  promptsStore: ReturnType<typeof createPromptsStore>,
  config: MemoryConfig,
): void {
  const anchorOptions = {
    maxLength: Number.isInteger(config?.maxPromptLength) ? config.maxPromptLength : undefined,
  }
  const register = (name: string, order: number, label: string) => {
    ctx.effect(() => {
      try {
        return ctx.systemPrompt?.section(createLanguageAnchorSection(promptsStore, anchorOptions, { name, order }))
      } catch (error) {
        ctx.logger?.warn(`[dsh-my-memory] 语言锚点 section 注册失败（已降级：不注入）：${String(error)}`)
        return () => {}
      }
    }, label)
  }
  register(
    LANGUAGE_ANCHOR_FRONT_SECTION_NAME,
    LANGUAGE_ANCHOR_FRONT_SECTION_ORDER,
    'dsh-my-memory: language anchor prefix',
  )
  register(LANGUAGE_ANCHOR_SECTION_NAME, LANGUAGE_ANCHOR_SECTION_ORDER, 'dsh-my-memory: language anchor prompt section')
}

/** 注册写操作 API（/my-memory/api，需用户同意标记）。 */
function registerMemoryApi(
  ctx: DshContext,
  deps: {
    globalStore: ReturnType<typeof createStore>
    promptsStore: ReturnType<typeof createPromptsStore>
    config: MemoryConfig
    agentMemoryRuntime: AgentMemoryRuntime
  },
): void {
  const fence = createTrustFence(ctx) as (request: unknown) => boolean
  const apiHandler = createApiHandler({
    globalStore: deps.globalStore,
    promptsStore: deps.promptsStore,
    fence,
    logger: ctx.logger,
    config: { ...deps.config, maxEntryLength: maxEntryLengthOf(deps.config) },
    agentMemoryDeps: createAgentMemoryRouteDeps({
      logger: ctx.logger,
      enabled: deps.config?.agentMemory?.enabled,
      runtime: deps.agentMemoryRuntime,
    }),
  })
  ctx.effect(
    () =>
      ctx.webServer?.register({
        kind: 'prefix',
        path: '/my-memory/api',
        // 0.3.0 起宿主 WebRoute 缺省 required；本路由面向本机/受信代理，
        // 鉴权由自有 fence 承担，显式 anonymous 保持 0.2.x 契约。
        auth: 'anonymous',
        handler: apiHandler,
      }),
    'dsh-my-memory: /my-memory/api routes',
  )
}

/**
 * 注册 agent 记忆（issue #502 改版）：一段**正文全量注入** + 一个写入工具。
 *
 * 注入只含「全局层 + 当前项目」的每一条原文，其他项目不进上下文；写入纪律
 * 收进 `agent_memory_save` 的工具描述，常驻预算全留给正文。
 */
function registerAgentMemory(ctx: DshContext, config: MemoryConfig, runtime: AgentMemoryRuntime): void {
  // 关闭整块能力时**连注入段也不注册**：否则 agent 会被告知有一套它根本
  // 调不到的工具（section 在、工具不在），比没有这段更糟。
  if (config?.agentMemory?.enabled === false) return

  const view = createInjectView({ projectNames: () => runtime.index.projectNames() })
  ctx.effect(() => {
    try {
      return ctx.systemPrompt?.section(
        createAgentMemorySection({
          groups: view.groups,
          cwdOf: (context) => sessionCwdOf(ctx, context?.agent?.id),
        }),
      )
    } catch (error) {
      ctx.logger?.warn(`[dsh-my-memory] agent 记忆注入段注册失败（已降级）：${String(error)}`)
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

/** 从组装上下文的 agent id 取会话 cwd（空串表示没有项目上下文）。 */
function sessionCwdOf(ctx: DshContext, agentId: string | undefined): string {
  if (agentId === undefined || agentId === '') return ''
  const cwd = ctx.sessions?.get(agentId)?.header?.cwd
  return typeof cwd === 'string' ? cwd : ''
}

/** 插件状态查询（#155 聚合层）：返回全局记忆条目数 + 启动日志。 */
function registerMemoryStatusQuery(
  ctx: DshContext,
  globalStore: ReturnType<typeof createStore>,
  startup: { config: MemoryConfig },
) {
  ctx.on('plugin:status-query', ({ plugin }: { plugin: string }) => {
    if (plugin !== 'dsh-my-memory') return undefined
    return {
      ok: true,
      value: {
        plugin: 'dsh-my-memory',
        config: { keys: ['maxEntryLength', 'saveApproval'] },
        running: true,
        stats: { globalEntries: globalStore.state?.items?.length ?? 0 },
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
