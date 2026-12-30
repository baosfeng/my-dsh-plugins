// ── pill：每项独立胶囊（各自 useDialog + 各自面板）与 dock 行 ───────────
function useNow(active: boolean, tickKey: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
  }, [tickKey])
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

function useNarrowViewport(): boolean {
  const read = (): boolean =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 390px)').matches
      : false
  const [narrow, setNarrow] = useState(read)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 390px)')
    const onChange = (): void => setNarrow(query.matches)
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    }
    if (typeof query.addListener === 'function') {
      query.addListener(onChange)
      return () => query.removeListener(onChange)
    }
    return
  }, [])
  return narrow
}

function resolveLayoutContainer(el: HTMLElement): HTMLElement | null {
  const dock = typeof el.closest === 'function' ? (el.closest('[data-composer-dock]') as HTMLElement | null) : null
  // The dock shrinks to its content; measure the composer root (its parent) for available width.
  if (dock !== null && dock.parentElement !== null && dock.parentElement.getBoundingClientRect().width > 0) {
    return dock.parentElement
  }
  let current: HTMLElement | null = dock !== null ? dock.parentElement : el.parentElement
  while (current !== null) {
    if (current.getBoundingClientRect().width > 0) return current
    current = current.parentElement
  }
  return dock
}

function useContainerWidth(ref: { current: unknown }, active: boolean): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current as HTMLElement | null
    const target = el !== null && el !== undefined ? resolveLayoutContainer(el) : null
    if (target === null) return
    const update = (): void => setWidth(target.getBoundingClientRect().width)
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(target)
    return () => observer.disconnect()
  }, [ref, active])
  return width
}

function effectiveMode(
  config: StatusBarConfig,
  narrow: boolean,
  containerWidth: number,
  pillCount: number,
): DisplayMode {
  if (narrow) return 'icon'
  if (containerWidth > 0 && containerWidth < 420) return 'icon'
  if (config.mode === 'compact') return 'compact'
  if (containerWidth > 0) {
    const threshold = 700 + Math.max(0, pillCount - 3) * 70
    if (containerWidth < threshold) return 'compact'
  }
  return config.mode
}

interface DockEntry {
  id: ItemId
  temporary: boolean
}

function buildDockEntries(config: StatusBarConfig, snapshot: StatusSnapshot | null, offline: boolean): DockEntry[] {
  const entries: DockEntry[] = []
  const hideData = offline && !config.keepLastWhileOffline
  for (const item of config.items) {
    if (!item.enabled) continue
    if (item.id === 'connection') {
      entries.push({ id: 'connection', temporary: false })
      continue
    }
    if (hideData) continue
    if (item.id === 'clock' || snapshot !== null) entries.push({ id: item.id, temporary: false })
  }
  if (offline && !isEnabled(config, 'connection')) entries.push({ id: 'connection', temporary: true })
  return entries
}

function readSessionStats(useProjection: DockSlotProps['useProjection']): SessionStatsValue | null {
  if (typeof useProjection !== 'function') return null
  try {
    return normalizeSessionStats(useProjection('sessionStats'))
  } catch {
    return null
  }
}

function StatPill(props: StatPillProps): unknown {
  const dialog = useDialog()
  const texts = pillReadout(props.itemId, props.snapshot, props.offline, props.config, props.now)
  const offlineConnection = props.itemId === 'connection' && props.offline
  const className = offlineConnection ? 'pill stat-pill is-offline' : 'pill stat-pill'
  const attrs: Record<string, unknown> = {
    type: 'button',
    className,
    'data-dsh-status-bar': 'pill',
    'data-item': props.itemId,
    'data-mode': props.mode,
    'aria-label': itemTitle(props.itemId) + ': ' + texts.full,
    title: texts.full,
    'aria-haspopup': 'dialog',
    'aria-expanded': dialog.open,
    'aria-controls': dialog.panelId,
    onClick: () => dialog.setOpen(!dialog.open),
  }
  if (props.temporary) attrs['data-role'] = 'offline-temp-pill'
  return createElement(
    'span',
    {
      ref: dialog.rootRef,
      'data-dsh-status-bar': 'pill-anchor',
      className: 'anchor',
      style: { anchorName: dialog.anchorName },
    },
    createElement(
      'button',
      attrs,
      statusIcon(props.itemId),
      createElement(
        'span',
        { className: 'seg' },
        createElement('span', { className: 'seg-full' }, texts.full),
        createElement('span', { className: 'seg-compact' }, texts.compact),
      ),
    ),
    dialog.open ? createElement(StatPanel, { ...props, dialog }) : null,
  )
}

function StatusBarDock(props: DockSlotProps): unknown {
  const sessionId = props.sessionId ?? ''
  const runtime = props.runtime
  const configState = useConfigState()
  const config = configState.config
  const snapshotState = useSnapshot(sessionId, config.pollMs, runtime)
  const now = useNow(isEnabled(config, 'clock'), snapshotState.receivedAt)
  const narrow = useNarrowViewport()
  const sessionStats = readSessionStats(props.useProjection)
  const entries = buildDockEntries(config, snapshotState.snapshot, snapshotState.offline)
  const dockRef = useRef(null)
  const containerWidth = useContainerWidth(dockRef, entries.length > 0)
  if (sessionId === '' || entries.length === 0) return null
  const mode = effectiveMode(config, narrow, containerWidth, entries.length)
  const data: PanelData = {
    snapshot: snapshotState.snapshot,
    offline: snapshotState.offline,
    config,
    now,
    sessionStats,
    latencyMs: snapshotState.latencyMs,
    lastError: snapshotState.error,
  }
  const pills = entries.map((entry) =>
    createElement(StatPill, {
      ...data,
      key: (entry.temporary ? 'temp-' : '') + entry.id,
      itemId: entry.id,
      temporary: entry.temporary,
      mode,
    }),
  )
  return createElement(
    'span',
    { ref: dockRef, 'data-dsh-status-bar': 'pills', 'data-mode': mode, className: 'stat-pills' },
    ...pills,
  )
}
