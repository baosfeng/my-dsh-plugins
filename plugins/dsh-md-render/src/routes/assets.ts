/**
 * dsh-md-render — `/md-render/assets` 静态资源路由（mermaid 引擎 + panzoom + marked + highlight.js）。
 *
 * 四个库都**不内联**进 client bundle（issue #185 的 4.48 MB base64 冗余教训）：
 * `assets/mermaid-12.2.0.min.js`（5.49 MB）、`assets/panzoom-4.6.2.min.js`（10 KB）、
 * `assets/marked-18.1.0.umd.js`（47 KB，自研 markdown 渲染器的解析层）与
 * `assets/highlightjs-11.12.0.min.js`（129 KB，自研代码块渲染器的高亮层）
 * 由 webServer 静态托管，client 首次需要时 fetch 并按需注入 `<script>`（不影响启动速度）。
 * 缓存 / ETag / 304 / 405 语义与合并前的 dsh-mermaid-render 完全一致，只是前缀搬到本插件
 * 命名空间，并按**白名单文件名**分派（未登记的文件一律 404，不做目录穿越）。
 *
 * 本文件编译为 lib/routes/assets.js（产物必须提交）。
 */
import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rootContext } from 'dsh-shared'

import { ASSETS_PREFIX, HIGHLIGHTJS_FILE, MARKED_FILE, MERMAID_ENGINE_FILE, PANZOOM_FILE } from './paths.js'
import type { DshContext, ServerRequest, ServerResponse } from '../types.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
/** 静态资源目录：lib/routes/ → 包根 → assets/。 */
const ASSETS_DIR = join(__dirname, '..', '..', 'assets')
/** 发布面里的静态资源（文件名是白名单；单一真源在 routes/paths.ts）。 */
const ASSET_FILES: readonly string[] = [MERMAID_ENGINE_FILE, PANZOOM_FILE, MARKED_FILE, HIGHLIGHTJS_FILE]

/** 静态资源前缀来自单一真源 `src/routes/paths.ts`（同 config 路由）。 */
export { ASSETS_PREFIX }

/** 已注册资源的 disposer（按常驻 root 去重，与配置路由同款）。 */
const assetDisposers = new WeakMap<object, () => void>()

/** 资源缓存条目（读一次；几 MB 的文件不做每次请求的磁盘 IO）。 */
interface AssetCache {
  etag: string
  body: Buffer
  mtime: string
}

/** 注册静态资源路由（挂常驻 root + 去重，理由同 routes/config.ts）。 */
export function registerAssetRoutes(ctx: DshContext): void {
  // root 读法统一走 dsh-shared：0.3.0-rc.1 的 cordis 4.2 把 ctx.root 改成符号键，
  // 直接读普通属性会抛「without inject」（老宿主仍是普通属性，由 rootContext 兜底）。
  const target = rootContext(ctx)
  if (assetDisposers.has(target as object)) return
  assetDisposers.set(
    target as object,
    target.effect(
      () =>
        target.webServer?.register({
          kind: 'prefix',
          path: ASSETS_PREFIX,
          handler: createAssetHandler(),
        }),
      'dsh-md-render: /md-render/assets static route',
    ) as unknown as () => void,
  )
}

/** URL → 白名单里的资源文件名（未登记 / 形态不符 → null）。 */
export function assetNameOf(url?: string): string | null {
  const path = String(url ?? '')
    .split('?')[0]
    .split('#')[0]
  const name = path.slice(path.lastIndexOf('/') + 1)
  return ASSET_FILES.includes(name) ? name : null
}

/** 构造静态资源 handler（按文件名读一次 + 缓存；未登记 / 读不到 → 404 而不是抛错）。 */
export function createAssetHandler(): (request: ServerRequest, response: ServerResponse) => Promise<void> {
  const cache = new Map<string, AssetCache>()
  return async (request, response) => {
    if (request.method && request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405)
      response.end()
      return
    }
    const name = assetNameOf(request.url)
    if (name === null) {
      response.writeHead(404, { 'Content-Type': 'text/plain' })
      response.end('unknown asset')
      return
    }
    const loaded = cache.get(name) ?? loadAsset(name, response)
    if (loaded === null) return
    cache.set(name, loaded)
    if (request.headers['if-none-match'] === loaded.etag) {
      response.writeHead(304)
      response.end()
      return
    }
    response.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Content-Length': String(loaded.body.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: loaded.etag,
      'Last-Modified': loaded.mtime,
    })
    response.end(loaded.body)
  }
}

/** 读资源文件并构造缓存条目；读不到 → 404（返回 null）。 */
function loadAsset(name: string, response: ServerResponse): AssetCache | null {
  try {
    const file = join(ASSETS_DIR, name)
    const body = readFileSync(file)
    const stat = statSync(file)
    return { etag: `"${stat.size}-${stat.mtimeMs}"`, body, mtime: stat.mtime.toUTCString() }
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' })
    response.end('asset not found: ' + name + ' (run npm run build)')
    return null
  }
}
