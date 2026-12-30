/**
 * dsh-my-status-bar — resolve a session header from the host.
 *
 * Order: live ctx.sessions.get(id) -> cold sessionQuery.listSessions() ->
 * cold sessionPersistence.stat(id). header.createdAt is the only start-time
 * source; header.cwd is the only working-directory source. Never trusts a
 * client-supplied cwd.
 */
import type { DshContext, SessionHeader, SessionPersistenceService, SessionQueryService } from './types.js'

const SESSION_ID_RE = /^[A-Za-z0-9._-]{1,200}$/
const LOOKUP_TIMEOUT_MS = 2000

interface ResolvedSessionHeader {
  id: string
  createdAt: number
  cwd: string | null
}

type ResolvedSession = { ok: true; header: ResolvedSessionHeader } | { ok: false; reason: 'not-found' }

function isValidSessionId(value: string): boolean {
  return SESSION_ID_RE.test(value)
}

function normalizeHeader(header: SessionHeader | undefined, sessionId: string): ResolvedSessionHeader | null {
  if (header === undefined || header === null) return null
  const createdAt = header.createdAt
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt < 0) return null
  const cwd = typeof header.cwd === 'string' && header.cwd !== '' ? header.cwd : null
  return { id: sessionId, createdAt, cwd }
}

function timeoutSignal(): AbortSignal | undefined {
  try {
    return AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  } catch {
    return undefined
  }
}

async function lookupQuery(ctx: DshContext, sessionId: string): Promise<ResolvedSessionHeader | null> {
  const query = ctx.get?.('sessionQuery', false) as SessionQueryService | undefined
  if (query === undefined || typeof query.listSessions !== 'function') return null
  try {
    const records = await query.listSessions(timeoutSignal())
    const found = records.find((record) => record?.header?.id === sessionId)
    return normalizeHeader(found?.header, sessionId)
  } catch {
    return null
  }
}

async function lookupPersistence(ctx: DshContext, sessionId: string): Promise<ResolvedSessionHeader | null> {
  const persistence = ctx.get?.('sessionPersistence', false) as SessionPersistenceService | undefined
  if (persistence === undefined || typeof persistence.stat !== 'function') return null
  try {
    const snapshot = await persistence.stat(sessionId, { signal: timeoutSignal() })
    return normalizeHeader(snapshot?.header, sessionId)
  } catch {
    return null
  }
}

async function resolveSessionHeader(ctx: DshContext, sessionId: string): Promise<ResolvedSession> {
  const live = normalizeHeader(ctx.sessions?.get(sessionId)?.header, sessionId)
  if (live !== null) return { ok: true, header: live }
  const cold = (await lookupQuery(ctx, sessionId)) ?? (await lookupPersistence(ctx, sessionId))
  if (cold !== null) return { ok: true, header: cold }
  return { ok: false, reason: 'not-found' }
}

export { isValidSessionId, resolveSessionHeader }
