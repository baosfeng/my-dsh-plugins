/**
 * dsh-task-reliability — 模型请求失败自动重试（agent/request-finish waterfall）。
 *
 * 0.4 起宿主移除 agent/request-error，改为对每次模型请求尝试结束派发
 * agent/request-finish；仅失败结束原因（error / aborted）携带 failure，正常
 * 完成必须委托 next()，否则会把成功请求误重发。
 */
import { sleep } from './util.js'
import { RETRY_MAX_DELAY_MS } from './constants.js'
import type { NextFn, RequestFinishPayload, RetryBucket, SharedContext } from './types.js'

/** 请求级重试计数（按会话 + 时间窗）。 */
function retryBudget(sessionId: string, shared: SharedContext): RetryBucket {
  const now = Date.now()
  const bucket = shared.retryBuckets.get(sessionId)
  if (bucket === undefined || now - bucket.windowStart > 60000) {
    const next = { windowStart: now, count: 0 }
    shared.retryBuckets.set(sessionId, next)
    return next
  }
  return bucket
}

/** 信号是否已中止。 */
export function signalAborted(signal: { aborted?: boolean } | undefined): boolean {
  return signal !== undefined && signal !== null && signal.aborted === true
}

/** 从请求结束载荷中取出失败码；正常完成（stop / tool-calls / max-tokens 等）返回 undefined。 */
function failureCodeOf(payload: RequestFinishPayload | undefined): string | undefined {
  const reason = payload?.reason
  if (reason?.kind !== 'error' && reason?.kind !== 'aborted') return undefined
  return reason.failure?.code
}

/** agent/request-finish waterfall：可重试失败返回 retry，其余委托 next()。 */
export async function handleRequestFinish(
  payload: RequestFinishPayload | undefined,
  next: NextFn,
  shared: SharedContext,
): Promise<unknown> {
  const code = failureCodeOf(payload)
  if (typeof code !== 'string' || !shared.options.retryableCodes.has(code)) return next()
  const agent = payload?.agent
  if (agent === undefined || agent === null) return next()
  const bucket = retryBudget(agent.id, shared)
  if (bucket.count >= shared.options.retryMax) return next()
  bucket.count += 1
  if (await retryWait(payload, bucket, shared)) return next()
  logRetry(shared, agent.id, code, bucket.count)
  return { kind: 'retry' }
}

function logRetry(shared: SharedContext, sessionId: string, code: string, attempt: number): void {
  shared.ctx.logger?.info?.(
    `[dsh-task-reliability] 请求失败自动重试（sessionId=${sessionId}，错误码=${code}，第 ${attempt}/${shared.options.retryMax} 次）`,
  )
}

/** 指数退避等待：中途 abort 则放弃本次重试。 */
async function retryWait(
  payload: RequestFinishPayload | undefined,
  bucket: RetryBucket,
  shared: SharedContext,
): Promise<boolean> {
  const signal = payload?.signal
  const delay = Math.min(shared.options.retryBaseMs * 2 ** (bucket.count - 1), RETRY_MAX_DELAY_MS)
  if (signalAborted(signal)) return true
  await sleep(delay)
  return signalAborted(signal)
}
