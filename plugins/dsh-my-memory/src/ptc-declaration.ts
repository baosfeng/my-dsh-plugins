/**
 * dsh-my-memory — PTC 保留状态模式下的「重复声明自愈」提示注入。
 *
 * **为什么需要这一段**：executionMode persistent-in-memory（或 vm-script +
 * scriptPersistence true）下，同一个 Agent 的全部 run_code 调用共用一个
 * REPL / VM context，顶层 let / const / class 声明会**跨调用永久保留**。
 * 于是第二次用同一个名字就报 SyntaxError: Identifier ... has already been declared。
 * 模型看不到「已经用过哪些名字」的清单（词法绑定不出现在 globalThis），
 * 所以只能靠提示词告诉它怎么识别与自救。
 *
 * **注入判据**：只看 ptcRuntime.retainsState。它精确等于「存在跨调用词法
 * 残留」——per-call 与 vm-script + scriptPersistence false 都是 false，
 * 每次全新进程，没有这个坑；不保留状态的部署注入这段纯属噪音，故返回空串
 * （渲染器会丢弃空段，零字节成本）。
 *
 * **排位**：正文恒定、不随用户数据变化；排在记忆段之后、语言锚点之前
 * （AGENT_MEMORY 10210 → MEMORY 10220 → PTC 10225 → 语言锚点 10230），
 * 紧贴系统提示词末尾——模型在调用 run_code 前最后读到的就是这段自救路径。
 */

import { PTC_DECLARATION_SECTION_ORDER, replacementNoticeOf } from './section-orders.js'

/** section 名：固定字面量，宿主按 name 去重。 */
export const PTC_DECLARATION_SECTION_NAME = 'dsh-my-memory:ptc-declaration'

/** section 顺序：排在记忆段之后、语言锚点之前（见 section-orders.ts）。 */
export { PTC_DECLARATION_SECTION_ORDER }

/** 正文：只讲「怎么识别 + 怎么自救」，不写插件机制、不写实现细节。
 *  刻意压到最小：这段每轮常驻系统提示词，字数直接换 token；
 *  只保留「块作用域 + 两条退路 + 两个死路」，例子给最常用的一条。 */
const PTC_DECLARATION_TEXT = [
  '## 变量重复声明',
  '',
  '`run_code` 的顶层 `let` / `const` / `class` 跨调用保留，重名直接报 `SyntaxError`。而且上次的声明已经生效——哪怕程序随后抛错、或初始化时就失败，那个名字仍然被占着。',
  '',
  '把主体放进块作用域，块内可反复复用同一名字：',
  '',
  '```ts',
  '{',
  '  const result = await tools.bash({ description: "...", command: "..." })',
  '  console.log(result.stdout.text)',
  '}',
  '```',
  '',
  '需要返回值时改用 `await (async () => { ... })()`；也可以直接用 `var` 重声明。`void` / `delete` 释放不了名字。',
].join('\n')

/** 注入配置：只依赖「当前环境是否保留状态」。 */
export interface PtcDeclarationSectionOptions {
  /** 当前 PTC 运行时是否跨调用保留状态；读不到运行时视为不保留。 */
  retainsState: () => boolean
}

/** 构建 PTC 重复声明提示的 section 注册对象（text 为 provider）。 */
export function createPtcDeclarationSection(options: PtcDeclarationSectionOptions): {
  name: string
  order: number
  text: () => string
  interpolate: false
  replacement: string
} {
  return {
    name: PTC_DECLARATION_SECTION_NAME,
    order: PTC_DECLARATION_SECTION_ORDER,
    replacement: replacementNoticeOf(PTC_DECLARATION_SECTION_NAME),
    // 正文含反引号与花括号片段，是给模型的字面说明，不是宿主模板。
    interpolate: false,
    text: () => (options.retainsState() ? PTC_DECLARATION_TEXT : ''),
  }
}

/** 导出正文供测试逐条断言（不重复维护期望文案）。 */
export const PTC_DECLARATION_SECTION_TEXT = PTC_DECLARATION_TEXT
