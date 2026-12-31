// ── store：配置（服务端同步）+ 最近快照（设置页预览用）───────────────
const ITEM_IDS: ItemId[] = ['git', 'cpu', 'session', 'memory', 'clock', 'connection', 'disk', 'battery', 'network']
const POLL_OPTIONS: number[] = [2000, 5000, 10000, 30000]
const POLL_LABELS: Record<number, string> = { 2000: '2s', 5000: '5s', 10000: '10s', 30000: '30s' }
const DEFAULT_ENABLED: Record<ItemId, boolean> = {
  git: true,
  cpu: true,
  session: true,
  memory: false,
  clock: false,
  connection: false,
  disk: false,
  battery: false,
  network: false,
}

function createDefaultConfig(): StatusBarConfig {
  return {
    version: 1,
    mode: 'full',
    pollMs: 5000,
    keepLastWhileOffline: true,
    items: ITEM_IDS.map((id) => ({ id, enabled: DEFAULT_ENABLED[id] })),
  }
}

function isItemId(value: unknown): value is ItemId {
  return typeof value === 'string' && ITEM_IDS.indexOf(value as ItemId) >= 0
}

function isPollMs(value: unknown): value is number {
  return typeof value === 'number' && POLL_OPTIONS.indexOf(value) >= 0
}

function normalizeItemEntry(entry: unknown): ConfigItem | null {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return null
  const row = entry as Record<string, unknown>
  if (!isItemId(row.id)) return null
  const enabled = typeof row.enabled === 'boolean' ? row.enabled : DEFAULT_ENABLED[row.id]
  return { id: row.id, enabled }
}

function normalizeItems(raw: unknown): ConfigItem[] | null {
  if (!Array.isArray(raw)) return null
  const items: ConfigItem[] = []
  const seen: ItemId[] = []
  for (const entry of raw) {
    const item = normalizeItemEntry(entry)
    if (item === null || seen.indexOf(item.id) >= 0) continue
    seen.push(item.id)
    items.push(item)
  }
  return items
}

function appendMissingItems(items: ConfigItem[]): ConfigItem[] {
  for (const fallback of createDefaultConfig().items) {
    if (items.every((item) => item.id !== fallback.id)) items.push(fallback)
  }
  return items
}

/** 与服务端 normalizeConfig 同口径的防御式归一化。 */
function normalizeConfig(raw: unknown): StatusBarConfig {
  const out = createDefaultConfig()
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out
  const src = raw as Record<string, unknown>
  if (src.mode === 'full' || src.mode === 'compact') out.mode = src.mode
  if (isPollMs(src.pollMs)) out.pollMs = src.pollMs
  if (typeof src.keepLastWhileOffline === 'boolean') out.keepLastWhileOffline = src.keepLastWhileOffline
  const items = normalizeItems(src.items)
  if (items !== null) out.items = appendMissingItems(items)
  return out
}

interface ConfigStore {
  state: ConfigStoreState
  listeners: Array<() => void>
}

const configStore: ConfigStore = {
  state: {
    config: createDefaultConfig(),
    loaded: false,
    loading: false,
    loadError: '',
    saving: false,
    saveState: 'idle',
    saveError: '',
    lastSaved: createDefaultConfig(),
  },
  listeners: [],
}

function getConfigState(): ConfigStoreState {
  return configStore.state
}

function subscribeConfig(listener: () => void): () => void {
  configStore.listeners.push(listener)
  return () => {
    const index = configStore.listeners.indexOf(listener)
    if (index >= 0) configStore.listeners.splice(index, 1)
  }
}

function emitConfig(next: ConfigStoreState): void {
  configStore.state = next
  for (const listener of configStore.listeners.slice()) {
    try {
      listener()
    } catch {
      // listener errors never break the store
    }
  }
}

function ensureConfigLoaded(): void {
  const current = configStore.state
  if (current.loaded || current.loading) return
  emitConfig({ ...current, loading: true, loadError: '' })
  void apiFetchConfig()
    .then((config) => {
      emitConfig({
        ...configStore.state,
        config,
        lastSaved: config,
        loaded: true,
        loading: false,
        loadError: '',
        saveState: 'saved',
        saveError: '',
      })
    })
    .catch((error: unknown) => {
      emitConfig({
        ...configStore.state,
        config: createDefaultConfig(),
        lastSaved: createDefaultConfig(),
        loading: false,
        loadError: errorText(error),
      })
    })
}

let saveSeq = 0
let saveChain: Promise<void> = Promise.resolve()

function commitConfig(nextConfig: StatusBarConfig): void {
  const seq = ++saveSeq
  emitConfig({ ...configStore.state, config: nextConfig, saving: true, saveState: 'saving', saveError: '' })
  saveChain = saveChain.then(async () => {
    try {
      const saved = await apiSaveConfig(nextConfig)
      const base = { ...configStore.state, lastSaved: saved, loaded: true }
      if (seq !== saveSeq) {
        emitConfig(base)
        return
      }
      emitConfig({ ...base, config: saved, saving: false, saveState: 'saved', saveError: '' })
    } catch (error) {
      if (seq !== saveSeq) return
      emitConfig({
        ...configStore.state,
        config: configStore.state.lastSaved,
        saving: false,
        saveState: 'error',
        saveError: errorText(error),
      })
    }
  })
}

function resetConfigToDefault(): void {
  commitConfig(createDefaultConfig())
}

function useConfigState(): ConfigStoreState {
  const [state, setState] = useState(() => getConfigState())
  useEffect(() => {
    const unsubscribe = subscribeConfig(() => setState(getConfigState()))
    ensureConfigLoaded()
    return unsubscribe
  }, [])
  return state
}

interface RuntimeStore {
  state: RuntimeState
  listeners: Array<() => void>
}

const runtimeStore: RuntimeStore = {
  state: { snapshot: null, offline: false, receivedAt: 0 },
  listeners: [],
}

function getRuntimeState(): RuntimeState {
  return runtimeStore.state
}

function subscribeRuntime(listener: () => void): () => void {
  runtimeStore.listeners.push(listener)
  return () => {
    const index = runtimeStore.listeners.indexOf(listener)
    if (index >= 0) runtimeStore.listeners.splice(index, 1)
  }
}

function setRuntimeState(next: RuntimeState): void {
  runtimeStore.state = next
  for (const listener of runtimeStore.listeners.slice()) {
    try {
      listener()
    } catch {
      // listener errors never break the store
    }
  }
}

function useRuntimeState(): RuntimeState {
  const [state, setState] = useState(() => getRuntimeState())
  useEffect(() => {
    const unsubscribe = subscribeRuntime(() => setState(getRuntimeState()))
    return unsubscribe
  }, [])
  return state
}
