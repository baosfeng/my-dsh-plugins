/**
 * dsh-my-status-bar — /my-status-bar/api routes.
 *
 *  GET  /snapshot?sessionId=  -> { ok:true, value:Snapshot }
 *  GET  /config               -> { ok:true, value:Config }
 *  POST /config { config: Partial<Config> } -> { ok:true, value:Config }
 *
 * Registration uses the host's default auth:'required' (same-origin browser
 * fetch carries the Host cookie). Session data is never served anonymously.
 */
import { readJsonBody, writeJson } from 'dsh-shared'
import { ConfigValidationError, mergeConfigPatch, readConfig, saveConfig } from './config.js'
import type { GitCollector } from './git.js'
import { isValidSessionId, resolveSessionHeader } from './session.js'
import type { ResourceSampler } from './resources.js'
import type { SystemSampler } from './system.js'
import type { DshContext, ServerRequest, ServerResponse } from './types.js'

export const API_PREFIX = '/my-status-bar/api'

export interface ApiDeps {
  ctx: DshContext
  system: SystemSampler
  git: GitCollector
  resources: ResourceSampler
}

type RouteHandler = (deps: ApiDeps, request: ServerRequest, url: URL, response: ServerResponse) => void | Promise<void>

const ROUTES: ReadonlyArray<{ method: string; path: string; handle: RouteHandler }> = [
  { method: 'GET', path: API_PREFIX + '/snapshot', handle: handleSnapshot },
  { method: 'GET', path: API_PREFIX + '/config', handle: handleConfigGet },
  { method: 'POST', path: API_PREFIX + '/config', handle: handleConfigSave },
]

export function createApiHandler(deps: ApiDeps): (request: ServerRequest, response: ServerResponse) => Promise<void> {
  return async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://dsh.internal')
      const path = url.pathname.replace(/\/+$/, '')
      const method = request.method ?? 'GET'
      const route = ROUTES.find((entry) => entry.method === method && entry.path === path)
      if (route === undefined) {
        writeJson(response, 404, {
          ok: false,
          error: { code: 'not-found', message: 'unknown my-status-bar API route' },
        })
        return
      }
      await route.handle(deps, request, url, response)
    } catch (error) {
      writeJson(response, 500, {
        ok: false,
        error: { code: 'internal', message: error instanceof Error ? error.message : String(error) },
      })
    }
  }
}

async function handleSnapshot(
  deps: ApiDeps,
  _request: ServerRequest,
  url: URL,
  response: ServerResponse,
): Promise<void> {
  const sessionId = url.searchParams.get('sessionId') ?? ''
  if (!isValidSessionId(sessionId)) {
    writeJson(response, 400, {
      ok: false,
      error: { code: 'invalid-session-id', message: 'sessionId must match [A-Za-z0-9._-]{1,200}' },
    })
    return
  }
  const resolved = await resolveSessionHeader(deps.ctx, sessionId)
  if (!resolved.ok) {
    writeJson(response, 404, {
      ok: false,
      error: { code: 'session-not-found', message: 'session not found' },
    })
    return
  }
  const sampledAt = Date.now()
  const system = deps.system.snapshot(sampledAt)
  const resources = await deps.resources.sample(sampledAt, resolved.header.cwd ?? '')
  const gitResult = await deps.git.collect(resolved.header.cwd)
  writeJson(response, 200, {
    ok: true,
    value: {
      sampledAt,
      session: {
        id: resolved.header.id,
        createdAt: resolved.header.createdAt,
        cwd: resolved.header.cwd,
      },
      system,
      disk: resources.disk,
      battery: resources.battery,
      network: resources.network,
      git: gitResult.git,
      gitState: gitResult.gitState,
    },
  })
}

async function handleConfigGet(
  _deps: ApiDeps,
  _request: ServerRequest,
  _url: URL,
  response: ServerResponse,
): Promise<void> {
  writeJson(response, 200, { ok: true, value: await readConfig() })
}

async function handleConfigSave(
  _deps: ApiDeps,
  request: ServerRequest,
  _url: URL,
  response: ServerResponse,
): Promise<void> {
  let body: Record<string, unknown>
  try {
    body = await readJsonBody(request)
  } catch {
    writeJson(response, 400, {
      ok: false,
      error: { code: 'invalid-body', message: 'request body must be valid JSON' },
    })
    return
  }
  const current = await readConfig()
  try {
    const next = mergeConfigPatch(current, body.config)
    await saveConfig(next)
    writeJson(response, 200, { ok: true, value: next })
  } catch (error) {
    if (error instanceof ConfigValidationError) {
      writeJson(response, 400, {
        ok: false,
        error: { code: 'invalid-config', message: error.message },
      })
      return
    }
    writeJson(response, 500, {
      ok: false,
      error: { code: 'config-write-failed', message: error instanceof Error ? error.message : String(error) },
    })
  }
}
