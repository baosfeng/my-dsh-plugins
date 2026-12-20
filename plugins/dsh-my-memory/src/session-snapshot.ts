/**
 * dsh-my-memory — 把记忆类 section 的文本冻结到「会话首次组装」那一刻。
 *
 * 宿主的 system prompt 是增量投影：provider 文本每变一次，它就把变化后的整份
 * prompt 追加进当前会话历史（`in-history`）。记忆内容属于会话启动时的上下文，
 * 中途改写不应再向进行中的会话广播；只有新建会话才读取新记忆。
 *
 * 两层冻结：
 *  - 进程内用 WeakMap 以宿主每次组装传入的同一个 Agent 对象为键（热路径不读盘）；
 *  - 首次结果同步落到 $DSH_HOME/my-memory/session-snapshots/<分区>/<sessionId>.txt，
 *    同一会话重启 / 续跑时仍拿首轮快照，不会因为新进程重新读取记忆而追加 system 更新。
 *
 * 没有 agent 的上下文（预览 / 单测）不冻结，仍按调用时求值。
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { dshHome } from './store.js'

/** 组装上下文里冻结所需的会话对象形状（宿主实际传 Agent）。 */
export interface SessionContextLike {
  agent?: { id?: string }
}

/** 冻结选项。 */
export interface FreezeBySessionOptions {
  /** 落盘分区名（global-memory / agent-memory）；省略时只在进程内冻结。 */
  persist?: string
}

/** 会话快照文件：命名空间隔离两类记忆，sessionId 编码后作文件名。 */
function snapshotFile(persist: string, sessionId: string): string {
  return join(dshHome(), 'my-memory', 'session-snapshots', persist, `${encodeURIComponent(sessionId)}.txt`)
}

/** 读首轮快照；不存在 / 不可读按未冻结处理。 */
function readSnapshot(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
}

/** 原子写快照；失败不拖垮组装，本进程仍由 WeakMap 冻结。 */
function writeSnapshot(file: string, text: string): void {
  const tmp = `${file}.${process.pid}.tmp`
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(tmp, text, 'utf8')
    renameSync(tmp, file)
  } catch {
    try {
      rmSync(tmp, { force: true })
    } catch {
      /* ignore */
    }
  }
}

/** 该会话的落盘快照路径；未配置 persist 分区或无 session id 时 undefined。 */
function snapshotFileOf(persist: string | undefined, agent: { id?: string }): string | undefined {
  if (persist === undefined) return undefined
  const id = typeof agent.id === 'string' && agent.id !== '' ? agent.id : undefined
  return id === undefined ? undefined : snapshotFile(persist, id)
}

/** 复用首轮落盘的快照并写进进程内缓存；没有可用快照时 undefined。 */
function reuseSnapshot(file: string | undefined, agent: object, frozen: WeakMap<object, string>): string | undefined {
  if (file === undefined) return undefined
  const saved = readSnapshot(file)
  if (saved === undefined) return undefined
  frozen.set(agent, saved)
  return saved
}

/**
 * 把 section 文本按会话冻结：同一 Agent 对象第一次渲染的结果此后原样返回；
 * 给了 persist 分区时，同一 sessionId 跨进程也复用首轮落盘的快照。
 *
 * @param render - 首次组装时的取文本函数。
 * @param options - persist 分区名（省略 = 仅进程内冻结）。
 * @returns 宿主可直接用作 section.text 的 provider。
 */
export function freezeBySession<C extends SessionContextLike>(
  render: (context: C | undefined) => string,
  options: FreezeBySessionOptions = {},
): (context?: C) => string {
  const frozen = new WeakMap<object, string>()
  return (context) => {
    const agent = context?.agent
    if (agent === undefined) return render(context)
    const hit = frozen.get(agent)
    if (hit !== undefined) return hit

    const file = snapshotFileOf(options.persist, agent)
    const saved = reuseSnapshot(file, agent, frozen)
    if (saved !== undefined) return saved

    const text = render(context)
    frozen.set(agent, text)
    if (file !== undefined) writeSnapshot(file, text)
    return text
  }
}
