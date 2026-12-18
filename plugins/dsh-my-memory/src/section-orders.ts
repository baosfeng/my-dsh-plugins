/**
 * dsh-my-memory — 五个系统提示段的统一排位。
 *
 * **两套布局，按「规则是否每轮变」分**：
 *
 * 近恒定段（用户提示词、语言锚点、PTC 自救）——正文只随用户编辑变，位置按
 * 「模型什么时候读到最有效」定：
 *  - 全局提示词（-1100）仍是第一条用户硬规则，先于宿主身份段（-1000）；
 *  - 语言锚点（10230）与 PTC（10225）排到系统提示词最末，紧贴对话历史。
 *    前者是输出格式约束（每 token 生效；每次组装追加重申序号以触发宿主增量
 *    更新，见 language-anchor.ts），后者只讲 run_code 的自救路径
 *    （与工具语义相邻），两者都希望是「进入本轮消息前最后读到的规则」。
 *
 * 易变段（agent 记忆、全局记忆）——每次写入都变，必须留在宿主固定段之后，
 * 缓存断点落在它们身上：一次记忆写入只失效自己与后面的段，而不是整个前缀。
 *
 * 宿主按 order 升序拼接（同 order 按 name 的 code-unit 序），order 只校验
 * 是否有限数，负数合法。
 */

/** 全局提示词段：用户硬规则，排在一切宿主说明之前（含身份段）。 */
export const PROMPTS_SECTION_ORDER = -1100

/** 语言锚点段：输出语言约束，排在最末——模型进入本轮消息前最后读到它。 */
export const LANGUAGE_ANCHOR_SECTION_ORDER = 10230

/** PTC 重复声明自救提示段（与版本绑定、运行期完全不变）：紧跟记忆段之后，
 *  与 run_code 的工具语义相邻。 */
export const PTC_DECLARATION_SECTION_ORDER = 10225

/** agent 记忆正文段（体量最大，agent 写入记忆时变；留在宿主固定段之后）。 */
export const AGENT_MEMORY_SECTION_ORDER = 10210

/** 全局记忆段（用户增删时变）。 */
export const MEMORY_SECTION_ORDER = 10220

/**
 * 宿主默认的 section 更新前言是英文（`The following replaces...`）。
 * 给 `PromptSection.replacement` 传这份中文前言，避免每步语言锚点更新时
 * 夹带一行英文——正文本来就只有中文规则。
 */
export function replacementNoticeOf(sectionName: string): string {
  return `以下内容替换早先来自 ${sectionName} 的指令。`
}
