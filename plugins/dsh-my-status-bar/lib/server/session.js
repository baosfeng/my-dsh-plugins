const SESSION_ID_RE = /^[A-Za-z0-9._-]{1,200}$/;
const LOOKUP_TIMEOUT_MS = 2000;
function isValidSessionId(value) {
    return SESSION_ID_RE.test(value);
}
function normalizeHeader(header, sessionId) {
    if (header === undefined || header === null)
        return null;
    const createdAt = header.createdAt;
    if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt < 0)
        return null;
    const cwd = typeof header.cwd === 'string' && header.cwd !== '' ? header.cwd : null;
    return { id: sessionId, createdAt, cwd };
}
function timeoutSignal() {
    try {
        return AbortSignal.timeout(LOOKUP_TIMEOUT_MS);
    }
    catch {
        return undefined;
    }
}
async function lookupQuery(ctx, sessionId) {
    const query = ctx.get?.('sessionQuery', false);
    if (query === undefined || typeof query.listSessions !== 'function')
        return null;
    try {
        const records = await query.listSessions(timeoutSignal());
        const found = records.find((record) => record?.header?.id === sessionId);
        return normalizeHeader(found?.header, sessionId);
    }
    catch {
        return null;
    }
}
async function lookupPersistence(ctx, sessionId) {
    const persistence = ctx.get?.('sessionPersistence', false);
    if (persistence === undefined || typeof persistence.stat !== 'function')
        return null;
    try {
        const snapshot = await persistence.stat(sessionId, { signal: timeoutSignal() });
        return normalizeHeader(snapshot?.header, sessionId);
    }
    catch {
        return null;
    }
}
async function resolveSessionHeader(ctx, sessionId) {
    const live = normalizeHeader(ctx.sessions?.get(sessionId)?.header, sessionId);
    if (live !== null)
        return { ok: true, header: live };
    const cold = (await lookupQuery(ctx, sessionId)) ?? (await lookupPersistence(ctx, sessionId));
    if (cold !== null)
        return { ok: true, header: cold };
    return { ok: false, reason: 'not-found' };
}
export { isValidSessionId, resolveSessionHeader };
