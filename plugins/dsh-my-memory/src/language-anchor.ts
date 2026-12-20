/**
 * dsh-my-memory — 语言锚点注入（独立 section，排在系统提示词最末）。
 *
 * **为什么单独成段**：输出语言约束是每 token 生效的格式要求，没有「决策点」，
 * 位置越靠近本轮用户消息越有效。它原先混在全局提示词段（-1100）里，与 66 KB
 * 工具说明同处系统提示词前缀开头，实测在长会话后段被稀释。
 *
 * **正文来源**：`builtin:think-zh`（原 dsh-think-zh-expand 的中文思考指令）。
 * 这里只换注入通道、不复制文案——用户照旧在设置页「全局提示词」里编辑，
 * 改完下一轮组装即生效；全局提示词段通过 `excludeBuiltins` 把这条让出来，
 * 保证同一份正文在初始系统提示词里只出现一次。
 *
 * **只在首次组装注入（文本恒定）**：此前曾在正文末尾追加「第 N 次重申 +
 * 时间戳」触发宿主每步增量更新；真实会话里 201 次锚点更新期间 97% 的 reasoning
 * 仍是英文，且单会话累积 24 万字符重复文本，既贵又无效，已撤回。
 *
 * **关闭方式**：在设置页把该条停用或删除，本段输出空串，渲染器丢弃。
 */

import type { PromptBuiltin, PromptItem } from './prompt-types.js'
import { DEFAULT_MAX_PROMPT_LENGTH } from './prompt-types.js'
import { LANGUAGE_ANCHOR_SECTION_ORDER, replacementNoticeOf } from './section-orders.js'

/** section 名：固定字面量，宿主按 name 去重（也是同 order 的排序键）。 */
export const LANGUAGE_ANCHOR_SECTION_NAME = 'dsh-my-memory:language-anchor'

/** 承接语言锚点的内置条目标识。 */
export const LANGUAGE_ANCHOR_BUILTIN: PromptBuiltin = 'builtin:think-zh'

/** 提示词只读视图（store 的 list()；注入只依赖这一个方法）。 */
export interface LanguageAnchorSource {
  list(): PromptItem[]
}

/** 注入配置（只有单条安全阀）。 */
export interface LanguageAnchorConfig {
  /** 正文上限，字符（非法值回落默认）。 */
  maxLength?: number
}

/** 构建语言锚点 section（text 为 provider：每次组装读内存态，改动下一轮生效）。 */
export function createLanguageAnchorSection(
  source: LanguageAnchorSource,
  config?: LanguageAnchorConfig,
): { name: string; order: number; text: () => string; interpolate: false; replacement: string } {
  const maxLength =
    Number.isInteger(config?.maxLength) && config!.maxLength! > 0 ? config!.maxLength! : DEFAULT_MAX_PROMPT_LENGTH
  return {
    name: LANGUAGE_ANCHOR_SECTION_NAME,
    order: LANGUAGE_ANCHOR_SECTION_ORDER,
    replacement: replacementNoticeOf(LANGUAGE_ANCHOR_SECTION_NAME),
    // 正文是用户数据，保持字面量：宿主不得把 `{{...}}` 当模板解析。
    interpolate: false,
    text: () => {
      const item = source
        .list()
        .find(
          (candidate) =>
            candidate.builtin === LANGUAGE_ANCHOR_BUILTIN &&
            candidate.enabled === true &&
            typeof candidate.text === 'string' &&
            candidate.text.trim() !== '',
        )
      if (item === undefined) return ''
      const text = (item.text.length <= maxLength ? item.text : item.text.slice(0, maxLength) + '…').trim()
      return text
    },
  }
}
