/**
 * dsh-my-status-bar — server entry (host half).
 *
 * Registers /my-status-bar/api on the resident root (registerResidentRoute +
 * rootContext) so profile plugin fiber recycling / HMR never leaves the route
 * 404 or duplicates the prefix. No background timers: every snapshot is
 * request-driven.
 */
import { registerResidentRoute, rootContext } from 'dsh-shared'
import { GitCollector } from './server/git.js'
import { API_PREFIX, createApiHandler } from './server/http.js'
import { ResourceSampler } from './server/resources.js'
import { SystemSampler } from './server/system.js'
import type { DshContext } from './server/types.js'

export const name = 'dsh-my-status-bar'

export const inject = ['webServer', 'sessions']

export function apply(ctx: DshContext): void {
  const root = rootContext(ctx)
  const webServer = ctx.webServer ?? root.webServer
  if (webServer === undefined) return
  const handler = createApiHandler({
    ctx,
    system: new SystemSampler(),
    git: new GitCollector(),
    resources: new ResourceSampler(),
  })
  registerResidentRoute(
    root,
    {
      kind: 'prefix',
      path: API_PREFIX,
      // Host default is 'required' since 0.3.0; same-origin fetch sends the cookie.
      auth: 'required',
      handler,
    },
    'dsh-my-status-bar: /my-status-bar/api routes',
    webServer,
  )
}
