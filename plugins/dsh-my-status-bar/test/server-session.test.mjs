import { describe, expect, test } from 'vitest'
import { isValidSessionId, resolveSessionHeader } from '../lib/server/session.js'

function ctxOf({ headers = {}, services = {} } = {}) {
  return {
    sessions: {
      get(id) {
        const header = headers[id]
        return header === undefined ? undefined : { header }
      },
    },
    get(name) {
      return services[name]
    },
  }
}

describe('session header resolution', () => {
  test('validates session id whitelist', () => {
    expect(isValidSessionId('sess-1.a_b')).toBe(true)
    expect(isValidSessionId('a')).toBe(true)
    for (const bad of ['', 'has space', 'a/b', 'id?x', 'x'.repeat(201), '中文']) {
      expect(isValidSessionId(bad)).toBe(false)
    }
  })

  test('live session header is used and header without cwd yields cwd null', async () => {
    const withCwd = await resolveSessionHeader(
      ctxOf({ headers: { s1: { id: 's1', createdAt: 123, cwd: '/work' } } }),
      's1',
    )
    expect(withCwd).toEqual({ ok: true, header: { id: 's1', createdAt: 123, cwd: '/work' } })
    const noCwd = await resolveSessionHeader(ctxOf({ headers: { s2: { id: 's2', createdAt: 456 } } }), 's2')
    expect(noCwd).toEqual({ ok: true, header: { id: 's2', createdAt: 456, cwd: null } })
  })

  test('invalid header falls through to cold lookup and missing session is not-found', async () => {
    const invalid = await resolveSessionHeader(
      ctxOf({ headers: { s1: { id: 's1', createdAt: 'nope', cwd: '/work' } } }),
      's1',
    )
    expect(invalid).toEqual({ ok: false, reason: 'not-found' })
    const missing = await resolveSessionHeader(ctxOf(), 'missing')
    expect(missing).toEqual({ ok: false, reason: 'not-found' })
  })

  test('cold session is resolved via sessionQuery.listSessions', async () => {
    let calledWith = null
    const ctx = ctxOf({
      services: {
        sessionQuery: {
          async listSessions(signal) {
            calledWith = signal
            return [{ header: { id: 'other', createdAt: 1 } }, { header: { id: 'cold', createdAt: 789 } }]
          },
        },
      },
    })
    const result = await resolveSessionHeader(ctx, 'cold')
    expect(result).toEqual({ ok: true, header: { id: 'cold', createdAt: 789, cwd: null } })
    expect(calledWith).toBeInstanceOf(AbortSignal)
  })

  test('cold session falls back to sessionPersistence.stat when query misses or throws', async () => {
    const persisted = {
      async stat(id) {
        return { header: { id, createdAt: 999, cwd: '/persisted' } }
      },
    }
    const queryMiss = ctxOf({
      services: { sessionQuery: { listSessions: async () => [] }, sessionPersistence: persisted },
    })
    expect(await resolveSessionHeader(queryMiss, 'cold')).toEqual({
      ok: true,
      header: { id: 'cold', createdAt: 999, cwd: '/persisted' },
    })
    const queryThrows = ctxOf({
      services: {
        sessionQuery: {
          listSessions: async () => {
            throw new Error('query offline')
          },
        },
        sessionPersistence: persisted,
      },
    })
    expect(await resolveSessionHeader(queryThrows, 'cold')).toEqual({
      ok: true,
      header: { id: 'cold', createdAt: 999, cwd: '/persisted' },
    })
  })

  test('persistence failure or missing service returns not-found', async () => {
    const throwing = ctxOf({
      services: {
        sessionPersistence: {
          async stat() {
            throw new Error('disk error')
          },
        },
      },
    })
    expect(await resolveSessionHeader(throwing, 'cold')).toEqual({ ok: false, reason: 'not-found' })
    const badShape = ctxOf({
      services: { sessionQuery: { listSessions: 'nope' }, sessionPersistence: { stat: 'nope' } },
    })
    expect(await resolveSessionHeader(badShape, 'cold')).toEqual({ ok: false, reason: 'not-found' })
  })
})
