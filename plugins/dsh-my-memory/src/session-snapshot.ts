/**
 * dsh-my-memory — 把记忆类 section 的文本冻结到「会话首次组装」那一刻。
 *
 * 宿主的 system prompt 是增量投影：provider 文本每变一次，它就把变化后的整份
 * prompt 追加进当前会话历史（`in-history`）。记忆内容属于会话启动时的上下文，
 * 中途改写不应再向进行中的会话广播；只有新建会话才读取新记忆。
 *
 * 宿主每次组装都传入同一个 Agent 对象（`AssembleContext.agent`），用 WeakMap
 * 以它为键：会话释放即可回收，不需要额外清理，也不会跨会话串文本。
 * 没有 agent 的上下文（预览 / 单测）不冻结，仍按调用时求值。
 */

/** 组装上下文里冻结所需的会话对象形状（宿主实际传 Agent）。 */
export interface SessionContextLike {
  agent?: { id?: string }
}

/**
 * 把 section 文本按会话冻结：同一 Agent 对象第一次渲染的结果此后原样返回。
 *
 * @param render - 首次组装时的取文本函数。
 * @returns 宿主可直接用作 section.text 的 provider。
 */
export function freezeBySession<C extends SessionContextLike>(
  render: (context: C | undefined) => string,
): (context?: C) => string {
  const frozen = new WeakMap<object, string>()
  return (context) => {
    const agent = context?.agent
    if (agent === undefined) return render(context)
    const hit = frozen.get(agent)
    if (hit !== undefined) return hit
    const text = render(context)
    frozen.set(agent, text)
    return text
  }
}
