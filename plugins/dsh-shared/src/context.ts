/**
 * dsh-shared — cordis 上下文兼容工具。
 *
 * **为什么需要这个文件（0.3.0-rc.1 适配）**：cordis 4.2 把 `ctx.root` 从普通实例属性
 * 改成符号键 `Symbol.for('cordis.root')`（宿主 `cordis/lib/index.js`：`symbols.root`，
 * `Context.root` 即该符号）。0.2.x（cordis 4.1）仍是普通属性。
 *
 * 在 4.2 上直接读 `ctx.root` 会**抛错**（上下文 Proxy 对未声明属性直接 throw
 * `cannot get property "root" without inject`），`?? ctx` 兜不住——
 * 5 个插件因此在 0.3.0-rc.1 上 `did not activate`（其中 guardian 被外层 try/catch
 * 吞掉，表现为 fiber 激活但 applyInner 未执行、路由 404 的静默降级）。
 *
 * 读法顺序：先符号（新宿主）、再旧属性（旧宿主）、最后回退自身。
 */

/** cordis 根上下文的全局符号键（`Symbol.for` 跨 realm 稳定）。 */
export const CORDIS_ROOT: symbol = Symbol.for('cordis.root')

/**
 * 取常驻根上下文：新宿主按符号读，旧宿主回退 `ctx.root`，都没有时返回自身。
 * @param ctx - 插件上下文（或已作用域化的上下文）。
 * @returns 根上下文（cordis `Context.root` 所指向的实例）。
 */
export function rootContext<C extends object>(ctx: C): C {
  const bySymbol = (ctx as unknown as Record<symbol, C | undefined>)[CORDIS_ROOT]
  if (bySymbol !== undefined) return bySymbol
  const legacy = (ctx as { root?: C }).root
  return legacy !== undefined ? legacy : ctx
}
