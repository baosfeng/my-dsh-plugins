/**
 * dsh-my-status-bar — client globals + shared contracts.
 * Parts are TS script files (no import/export) sharing the factory scope.
 */
declare function createElement(type: unknown, props?: unknown, ...children: unknown[]): unknown
declare function useState<T>(initial: T | (() => T)): [T, (v: T | ((prev: T) => T)) => void]
declare function useEffect(effect: () => void | (() => void), deps?: unknown[]): void
declare function useRef<T>(initial: T): { current: T }
declare function createPortal(children: unknown, container: Element | DocumentFragment): unknown

declare const exports: Record<string, unknown>
declare const module: { exports: Record<string, unknown> }

type ItemId = 'git' | 'cpu' | 'session' | 'memory' | 'clock' | 'connection' | 'disk' | 'battery' | 'network'
type DisplayMode = 'full' | 'compact' | 'icon'

interface ConfigItem {
  id: ItemId
  enabled: boolean
}

interface StatusBarConfig {
  version: 1
  mode: DisplayMode
  pollMs: number
  keepLastWhileOffline: boolean
  items: ConfigItem[]
}

interface SnapshotSession {
  id: string
  createdAt: number
  cwd: string | null
}

interface SnapshotSystem {
  cpuPct: number | null
  cpuCount: number
  load1: number | null
  load5: number | null
  load15: number | null
  memUsedPct: number
  memUsedBytes: number
  memFreeBytes: number | null
  memTotalBytes: number
  platform: string
  cpuModel: string | null
  uptimeSec: number | null
  cpuHistory: number[]
}

interface GitFileEntry {
  path: string
  status: string
}

interface GitCounts {
  modified: number
  added: number
  deleted: number
  untracked: number
  staged: number
  unstaged: number
  total: number
}

interface GitCommit {
  hash: string
  time: number
  subject: string
}

interface GitInfo {
  root: string
  repo: string
  branch: string | null
  upstream: string | null
  detached: boolean
  ahead: number
  behind: number
  counts: GitCounts
  files: GitFileEntry[]
  lastCommit: GitCommit | null
}

type GitState = 'ok' | 'no-cwd' | 'not-repo' | 'error'

interface StatusSnapshot {
  sampledAt: number
  session: SnapshotSession
  system: SnapshotSystem
  git: GitInfo | null
  gitState: GitState
  disk: SnapshotDisk | null
  battery: SnapshotBattery | null
  network: SnapshotNetwork | null
}

interface SnapshotDisk {
  usedPct: number
  usedBytes: number
  freeBytes: number
  totalBytes: number
  mount: string
}

type BatteryState = 'charging' | 'discharging' | 'full' | 'ac' | 'unknown'

interface SnapshotBattery {
  pct: number
  state: BatteryState
  remainingMin: number | null
  source: string
}

interface SnapshotNetwork {
  iface: string
  rxBytes: number
  txBytes: number
  rxRateBps: number | null
  txRateBps: number | null
}

interface ConfigStoreState {
  config: StatusBarConfig
  loaded: boolean
  loading: boolean
  loadError: string
  saving: boolean
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  saveError: string
  lastSaved: StatusBarConfig
}

interface RuntimeState {
  snapshot: StatusSnapshot | null
  offline: boolean
  receivedAt: number
}

interface SnapshotState {
  snapshot: StatusSnapshot | null
  offline: boolean
  receivedAt: number
  loading: boolean
  error: string
  latencyMs: number | null
}

interface SessionStatsValue {
  turns: number
  steps: number
  llmMs: number
  toolMs: number
  ttftMs: number
  ttftSteps: number
  decodeMs: number
  decodeTokens: number
}

interface ConnectionHandle {
  state?: {
    getSnapshot?: () => string | undefined
    subscribe?: (listener: () => void) => (() => void) | void
  }
  generation?: {
    getSnapshot?: () => unknown
    subscribe?: (listener: () => void) => (() => void) | void
  }
}

interface DockRuntime {
  connection: ConnectionHandle | null
  subscribeReset: (listener: () => void) => () => void
}

interface DockSlotProps {
  sessionId?: string
  runtime: DockRuntime
  useProjection?: (name: string) => unknown
}

interface ClientContext {
  get(name: string, strict?: boolean): unknown
  effect(callback: () => void | (() => void), label?: string): void
  inject?(deps: string[], callback: (scope: ClientContext) => void): unknown
  on?(name: string, listener: (...args: never[]) => unknown): (() => void) | void
}

interface SlotRegistrationOptions {
  name: string
  id: string
  order: number
  label?: () => string
}

interface SlotsService {
  inject(name: string, register: () => unknown): () => void
  register(options: SlotRegistrationOptions, component: unknown): unknown
}

interface DialogState {
  open: boolean
  setOpen: (open: boolean) => void
  rootRef: { current: unknown }
  panelRef: { current: unknown }
  panelId: string
  anchorName: string
}

interface PanelData {
  snapshot: StatusSnapshot | null
  offline: boolean
  config: StatusBarConfig
  now: number
  sessionStats: SessionStatsValue | null
  latencyMs: number | null
  lastError: string
}

interface StatPillProps extends PanelData {
  itemId: ItemId
  temporary: boolean
  mode: DisplayMode
}

interface StatPanelProps extends PanelData {
  itemId: ItemId
  dialog: DialogState
}

interface ItemHandlers {
  onToggle: (id: ItemId) => void
  onMove: (id: ItemId, delta: number) => void
}

interface BehaviorHandlers {
  onPoll: (pollMs: number) => void
  onMode: (mode: DisplayMode) => void
  onKeep: (value: boolean) => void
}
