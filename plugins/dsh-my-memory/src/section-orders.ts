/**
 * dsh-my-memory — 三个系统提示段的统一排位。
 *
 * **缓存前缀纪律**：宿主按 order 升序把各段拼成 system prompt，而 provider 的
 * 前缀缓存只认字节完全相同的开头。宿主自己的固定段占 -1000…10200（身份 /
 * persona / 工具说明 / 路径端点，末段 DEPLOYMENT_PERSONA_SUFFIX = 10200），
 * 这段基本恒定，是缓存前缀的主体。
 *
 * 本插件注入的全是**易变的用户数据**：全局提示词（用户手改）、记忆目录
 * （agent 写记忆时变）、全局记忆（每轮重新评分选条目）。排在 10200 之前，任何
 * 一次编辑都会让后面的 system prompt 连同全部历史消息一起失效；排在之后，
 * 抖动只落在 system prompt 尾部。
 *
 * 段间顺序按「一次编辑波及的字节最少」排：把大段（记忆目录，实测 ~6.6 KB）
 * 放在前，两个小段（提示词 ~120 B、记忆 ~200 B）放在后——这样改一条提示词只
 * 冲掉 200 B 而不是 6.6 KB；每轮可能重新评分的全局记忆段排在最后。
 */

/** agent 记忆说明 + 目录段（体量最大，agent 写入记忆时变）。 */
export const AGENT_MEMORY_SECTION_ORDER = 10210

/** 全局提示词段（用户手改，体量小）。 */
export const PROMPTS_SECTION_ORDER = 10220

/** 全局记忆段（每轮重新评分选条目，最容易抖动，放最后）。 */
export const MEMORY_SECTION_ORDER = 10230
