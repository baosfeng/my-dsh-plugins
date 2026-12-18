/**
 * dsh-my-memory — agent 记忆的注入 section（issue #502 改版）。
 *
 * 旧版注入「一整套规则 + 30 字目录摘要」：规则占了半屏、摘要短到只能猜，
 * 目录还把**别的项目**的条目摊进来（跨项目污染）。现在只注入正文——全局层
 * 与当前项目的每一条原文，其他项目不进上下文。
 *
 * 规则去哪了：写入纪律收进 `agent_memory_save` 的工具描述（只在要写的时候
 * 花 token），注入段只留一句「怎么改」。
 *
 * 分组标题必须带文件名（inject-source 提供 files）：只说「全局」时 agent 分不清
 * 条目住在 user.md 还是 feedback.md，改 / 删就会选错 target。
 */
import { renderInjection } from './inject.js'
import type { InjectGroup } from './inject.js'
import { AGENT_MEMORY_SECTION_ORDER, replacementNoticeOf } from '../section-orders.js'
import { freezeBySession } from '../session-snapshot.js'

/** 宿主组装时传给 section provider 的上下文（只用到 agent id 定位会话 cwd）。 */
export interface AssembleContextLike {
  agent?: { id?: string }
}

/** 注入数据源（首次会话组装时同步求值并冻结）。 */
export interface AgentMemoryInjectSource {
  /** 按会话 cwd 取两组条目（全局 + 当前项目，各带来源文件名）。 */
  groups: (cwd: string) => { global: InjectGroup; project: InjectGroup }
  /** 从组装上下文定位会话 cwd（空串 = 无项目上下文，只注入全局层）。 */
  cwdOf: (context: AssembleContextLike | undefined) => string
}

/**
 * 构造系统提示词 section。
 *
 * 同步求值：宿主 section.text() 是同步契约，异步读只会注入上一轮的空值。
 * 文本按会话在首次组装时冻结（`freezeBySession`）：记忆修改不再向进行中的
 * 会话追加 system 更新。读失败 / 计算异常只回退到**同一个 cwd** 上一次的
 * 文本——绝不把别的项目的缓存借给当前会话，也不让组装挂掉；有会话键时
 * 首次失败返回空串（不冻结失败结果，下次组装可重试）。
 */
export function createAgentMemorySection(source: AgentMemoryInjectSource): {
  name: string
  order: number
  text: (context?: AssembleContextLike) => string
  interpolate: false
  replacement: string
} {
  let lastCwd: string | undefined
  let lastText = ''
  const frozen = freezeBySession<AssembleContextLike>(
    (context) => {
      const cwd = source.cwdOf(context)
      const text = renderInjection(source.groups(cwd))
      lastCwd = cwd
      lastText = text
      return text
    },
    { persist: 'agent-memory' },
  )
  return {
    name: 'dsh-my-memory:agent-memory',
    order: AGENT_MEMORY_SECTION_ORDER,
    replacement: replacementNoticeOf('dsh-my-memory:agent-memory'),
    // 记忆正文是用户数据，绝不能当模板解析：一条含 {{...}} 的记忆曾让整轮组装抛错。
    interpolate: false,
    text: (context) => {
      if (context?.agent !== undefined) {
        try {
          return frozen(context)
        } catch {
          // 有会话快照时，失败不借用其它 cwd 的文本；下次组装允许重试。
          return ''
        }
      }
      let cwd: string | undefined
      try {
        cwd = source.cwdOf(context)
        const text = renderInjection(source.groups(cwd))
        lastCwd = cwd
        lastText = text
        return text
      } catch {
        return cwd !== undefined && cwd === lastCwd ? lastText : ''
      }
    },
  }
}
