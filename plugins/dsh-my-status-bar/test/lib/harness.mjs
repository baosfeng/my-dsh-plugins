import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** 临时目录（测试结束由调用方 removeTempDir 清理）。 */
export function makeTempDir(prefix = 'dsh-sb-') {
  return mkdtempSync(join(tmpdir(), prefix))
}

/** 清理 makeTempDir 创建的目录（强制递归删除，幂等）。 */
export function removeTempDir(dir) {
  rmSync(dir, { recursive: true, force: true })
}

/** 最小 HTTP 请求桩（AsyncIterable 供 readJsonBody 读取）。 */
export function makeRequest(method, url, body) {
  const chunks = body === undefined ? [] : [body]
  return {
    method,
    url,
    headers: {},
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk
    },
  }
}

/** 最小 HTTP 响应桩：记录状态码 / 响应头 / 文本 payload。 */
export function makeResponse() {
  let status = 0
  let headers = {}
  let payload = ''
  return {
    writeHead(code, responseHeaders) {
      status = code
      headers = responseHeaders ?? {}
    },
    end(chunk) {
      payload += chunk ?? ''
    },
    get status() {
      return status
    },
    get headers() {
      return headers
    },
    get payload() {
      return payload
    },
    json() {
      return JSON.parse(payload)
    },
  }
}

/** 假宿主 server ctx：sessions.get + 可选服务读取 + webServer.register 捕获。 */
export function makeServerContext({ headers = {}, get = () => undefined } = {}) {
  const routes = []
  const webServer = {
    register(route) {
      routes.push(route)
      return () => {}
    },
  }
  const ctx = {
    webServer,
    sessions: {
      get(id) {
        const header = headers[id]
        return header === undefined ? undefined : { header }
      },
    },
    get(name, strict) {
      return get(name, strict)
    },
    effect(fn) {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
  }
  return { ctx, routes }
}
