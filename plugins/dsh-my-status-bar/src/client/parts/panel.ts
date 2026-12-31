// ── panel：每项独立详情弹层（标题行 + 规则线 + 该项 details）──────────
const ITEM_TITLES: Record<ItemId, string> = {
  git: TEXT.gitTitle,
  cpu: TEXT.cpuTitle,
  session: TEXT.sessionTitle,
  memory: TEXT.memoryTitle,
  clock: TEXT.clockTitle,
  connection: TEXT.connectionTitle,
  disk: TEXT.diskTitle,
  battery: TEXT.batteryTitle,
  network: TEXT.networkTitle,
}

function itemTitle(id: ItemId): string {
  return ITEM_TITLES[id]
}

function diskMainText(disk: SnapshotDisk | null): string {
  return disk === null ? '—' : disk.usedPct + '%'
}

function batteryMainText(battery: SnapshotBattery | null): string {
  return battery === null ? '—' : battery.pct + '%'
}

function networkMainText(net: SnapshotNetwork | null): string {
  if (net === null || net.rxRateBps === null || net.txRateBps === null) return '—'
  return '↑ ' + formatRate(net.txRateBps) + ' · ↓ ' + formatRate(net.rxRateBps)
}

function snapshotMainText(itemId: ItemId, snapshot: StatusSnapshot, now: number): string {
  if (itemId === 'git') return gitSummaryLabel(snapshot)
  if (itemId === 'cpu') return cpuValueText(snapshot)
  if (itemId === 'session') return formatDuration(Math.max(0, now - snapshot.session.createdAt))
  if (itemId === 'memory') return snapshot.system.memUsedPct + '%'
  if (itemId === 'disk') return diskMainText(snapshot.disk)
  if (itemId === 'battery') return batteryMainText(snapshot.battery)
  if (itemId === 'network') return networkMainText(snapshot.network)
  return '—'
}

function panelMainText(itemId: ItemId, data: PanelData): string {
  if (itemId === 'connection') return connectionStatusText(data.offline, data.config.keepLastWhileOffline)
  if (itemId === 'clock') return formatClockTime(data.now, false)
  if (data.snapshot === null) return '—'
  return snapshotMainText(itemId, data.snapshot, data.now)
}

function panelTitleNode(itemId: ItemId, data: PanelData): unknown {
  if (itemId === 'connection' && data.offline) {
    return createElement(
      'span',
      { className: 'title-value is-warn' },
      createElement('span', { className: 'dot warn' }),
      connectionStatusText(data.offline, data.config.keepLastWhileOffline),
    )
  }
  return createElement('span', { className: 'title-value' }, panelMainText(itemId, data))
}

function StatPanel(props: StatPanelProps): unknown {
  const itemId = props.itemId
  const dialog = props.dialog
  const title = itemTitle(itemId)
  const panel = createElement(
    'div',
    {
      ref: dialog.panelRef,
      id: dialog.panelId,
      role: 'dialog',
      'aria-label': title + TEXT.detailSuffix,
      className: 'panel panel-card',
      'data-stat-key': itemId,
      style: { positionAnchor: dialog.anchorName },
    },
    createElement(
      'div',
      { className: 'panel-title' },
      createElement('span', { className: 'title-label' }, statusIcon(itemId), createElement('span', null, title)),
      panelTitleNode(itemId, props),
    ),
    createElement('div', { className: 'title-rule' }),
    ...renderPanelContent(itemId, props),
  )
  return createPortal(createElement('div', { 'data-dsh-status-bar': 'panel' }, panel), document.body)
}
