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
 * **排位**：正文恒定、不随用户数据变化，因此排在三个易变段之前
 * （AGENT_MEMORY 10210 / PROMPTS 10220 / MEMORY 10230），让它的缓存前缀
 * 永远不被后面的抖动波及。
 */

import { PTC_DECLARATION_SECTION_ORDER } from './section-orders.js'

/** section 名：固定字面量，宿主按 name 去重。 */
export const PTC_DECLARATION_SECTION_NAME = 'dsh-my-memory:ptc-declaration'

/** section 顺序：宿主固定段（止于 10200）之后、三个易变记忆段之前。 */
export { PTC_DECLARATION_SECTION_ORDER }

/** 正文：只讲「怎么识别 + 怎么自救」，不写插件机制、不写实现细节。 */
const PTC_DECLARATION_TEXT = [
  '## 保留环境里的变量重复声明',
  '',
  '`run_code` 的变量、函数与导入跨调用保留在同一个环境里。顶层 `let`、`const`、`class` 用过就一直在，再次声明同一个名字会报 `SyntaxError`。三个容易踩到的情形：',
  '',
  '1. **通用名反复用**：`result`、`data`、`lines`、`opts` 这类名字几乎每次都写，第二次就撞。',
  '2. **上次中途抛错，但声明已经生效**：program 在 `const a = ...` 之后抛错时，`a` 已经进环境；重跑同一段代码仍然撞它。',
  '3. **初始化失败的名字被永久占位**：`const x = (() => { throw new Error() })()` 报错后，`x` 读不到也改不掉，连重新声明都失败。',
  '',
  '## 遇到重复声明时怎么办',
  '',
  '按以下顺序取一种，优先级从高到低：',
  '',
  '**① 块作用域包裹（首选，不损失任何语义）**：把整段逻辑放进裸块或 IIFE，块内名字可随每轮复用。',
  '',
  '```ts',
  '{',
  '  const result = await tools.bash({ description: "取状态", command: "git status" })',
  '  console.log(result.stdout.text)',
  '}',
  '',
  '// 或需要返回值时',
  'await (async () => {',
  '  const result = await tools.bash({ description: "取状态", command: "git status" })',
  '  return { data: result.stdout.text }',
  '})()',
  '```',
  '',
  '**② 换名**：给短名字加后缀（`result2`、`lines_2`），或拼一个随机后缀。适合只用一次的中间值。',
  '',
  '**③ 改用 `var`**：`var` 允许重复声明，也支持顶层 `await`。代价是挂到 `globalThis` 上成为可枚举属性，并且没有暂时性死区保护。',
  '',
  '**④ 一次声明、之后只赋值**：先 `var slot = null`，后续只写 `slot = ...`。适合贯穿多轮复用同一个对象。',
  '',
  '**⑤ 挂到 `globalThis`**：`globalThis.cache = ...`。不占词法名、可覆盖、可 `delete`，但同样没有 TDZ 保护。',
  '',
  '**行不通的做法**：`void name` 不能释放词法名；`delete` 对 `var` 声明返回 `false`、删不掉；`var` 也不能覆盖已经存在的 `let`。别在这几条上浪费时间。',
  '',
  '另有两个固定被占用的名字：`_` 与 `_error` 在环境初始化时就已存在，写 `const _ = ...` 第一次成功、第二次撞车，直接用别的名字即可。',
  '',
  '## 写新代码时的默认做法',
  '',
  '新写 program 时优先把主体放进块作用域或 IIFE，块内放心使用 `result`、`data` 这类短名；只有需要在**后续调用**里继续访问的值，才提升到顶层并给一个不会重名的名字。',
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
} {
  return {
    name: PTC_DECLARATION_SECTION_NAME,
    order: PTC_DECLARATION_SECTION_ORDER,
    // 正文含反引号与花括号片段，是给模型的字面说明，不是宿主模板。
    interpolate: false,
    text: () => (options.retainsState() ? PTC_DECLARATION_TEXT : ''),
  }
}

/** 导出正文供测试逐条断言（不重复维护期望文案）。 */
export const PTC_DECLARATION_SECTION_TEXT = PTC_DECLARATION_TEXT
