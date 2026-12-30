// ── pill：dock 胶囊（分段读数 / 紧凑 / 离线标记）与弹层挂载 ─────────────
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

function useContainerWidth(ref: { current: unknown }, active: boolean): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current as HTMLElement | null
    const parent = el !== null && el !== undefined ? el.parentElement : null
    if (parent === null || typeof ResizeObserver === 'undefined') return
    const update = (): void => setWidth(parent.getBoundingClientRect().width)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [ref, active])
  return width
}

function segmentTexts(
  id: ItemId,
  snapshot: StatusSnapshot,
  offline: boolean,
  now: number,
): { full: string; compact: string } {
  if (id === 'git') {
    const compact = snapshot.gitState === 'ok' && snapshot.git !== null ? String(snapshot.git.counts.total) : '—'
    return { full: gitSummaryLabel(snapshot), compact }
  }
  if (id === 'cpu') {
    const value = cpuValueText(snapshot)
    return { full: TEXT.cpu + ' ' + value, compact: value }
  }
  if (id === 'session') {
    const value = formatDuration(Math.max(0, now - snapshot.session.createdAt))
    return { full: value, compact: value }
  }
  if (id === 'memory') {
    const value = snapshot.system.memUsedPct + '%'
    return { full: TEXT.memory + ' ' + value, compact: value }
  }
  if (id === 'clock') {
    const value = formatClockTime(now, false)
    return { full: value, compact: value }
  }
  const value = offline ? TEXT.offlineReconnecting : TEXT.online
  return { full: value, compact: value }
}

function appendDataSegments(
  nodes: unknown[],
  config: StatusBarConfig,
  snapshot: StatusSnapshot,
  offline: boolean,
  now: number,
): void {
  for (const item of config.items) {
    if (!item.enabled) continue
    if (item.id === 'connection' && offline) continue
    const texts = segmentTexts(item.id, snapshot, offline, now)
    if (nodes.length > 0) {
      nodes.push(createElement('span', { key: 'sep-' + item.id, className: 'separator', 'aria-hidden': 'true' }, '·'))
    }
    nodes.push(
      createElement(
        'span',
        { key: 'seg-' + item.id, className: 'seg' },
        statusIcon(item.id),
        createElement('span', { className: 'seg-full' }, texts.full),
        createElement('span', { className: 'seg-compact' }, texts.compact),
      ),
    )
  }
}

function appendOfflineSegment(nodes: unknown[], config: StatusBarConfig): void {
  if (nodes.length > 0) {
    nodes.push(createElement('span', { key: 'sep-offline', className: 'separator', 'aria-hidden': 'true' }, '·'))
  }
  const label = config.keepLastWhileOffline ? TEXT.offlineReconnecting : TEXT.offlineNoRetain
  nodes.push(
    createElement(
      'span',
      { key: 'offline', className: 'seg-offline' },
      createElement('span', { className: 'dot warn' }),
      label,
    ),
  )
}

function renderPillSegments(
  config: StatusBarConfig,
  snapshot: StatusSnapshot | null,
  offline: boolean,
  now: number,
): unknown[] {
  const nodes: unknown[] = []
  if (snapshot !== null && hasRetainedData(snapshot, offline, config)) {
    appendDataSegments(nodes, config, snapshot, offline, now)
  }
  if (offline) appendOfflineSegment(nodes, config)
  return nodes
}

function effectiveMode(config: StatusBarConfig, narrow: boolean, containerWidth: number): DisplayMode {
  if (config.mode === 'compact' || narrow) return 'compact'
  return containerWidth > 0 && containerWidth < 420 ? 'compact' : 'full'
}

function buildCustomize(dialogs: DialogState, runtime: DockRuntime): (() => void) | null {
  if (!runtime.canOpenSettings()) return null
  return () => {
    dialogs.setOpen(false)
    runtime.openSettings()
  }
}

function StatusBarDock(props: DockSlotProps): unknown {
  const sessionId = props.sessionId ?? ''
  const runtime = props.runtime
  const configState = useConfigState()
  const config = configState.config
  const snapshotState = useSnapshot(sessionId, config.pollMs, runtime)
  const now = useNow(isEnabled(config, 'clock'), snapshotState.receivedAt)
  const dialogs = useDialog()
  const narrow = useNarrowViewport()
  const hasContent = snapshotState.snapshot !== null || snapshotState.offline
  const containerWidth = useContainerWidth(dialogs.rootRef, hasContent)
  const segments = renderPillSegments(config, snapshotState.snapshot, snapshotState.offline, now)
  if (sessionId === '' || segments.length === 0) return null
  const mode = effectiveMode(config, narrow, containerWidth)
  const onCustomize = buildCustomize(dialogs, runtime)
  return createElement(
    'span',
    {
      ref: dialogs.rootRef,
      'data-dsh-status-bar': 'pill',
      className: 'anchor',
      style: { anchorName: dialogs.anchorName },
    },
    createElement(
      'button',
      {
        type: 'button',
        className: 'pill plugin-pill',
        'data-mode': mode,
        'aria-haspopup': 'dialog',
        'aria-expanded': dialogs.open,
        'aria-controls': dialogs.panelId,
        onClick: () => dialogs.setOpen(!dialogs.open),
      },
      ...segments,
    ),
    dialogs.open
      ? createElement(StatusBarPanel, {
          snapshot: snapshotState.snapshot,
          offline: snapshotState.offline,
          config,
          receivedAt: snapshotState.receivedAt,
          now,
          panelRef: dialogs.panelRef,
          panelId: dialogs.panelId,
          anchorName: dialogs.anchorName,
          onCustomize,
        })
      : null,
  )
}
