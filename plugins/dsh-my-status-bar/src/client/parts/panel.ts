// ── panel：每项独立详情弹层（标题行 + 规则线 + 该项 details）──────────
const ITEM_TITLES: Record<ItemId, string> = {
  git: TEXT.gitTitle,
  cpu: TEXT.cpuTitle,
  session: TEXT.sessionTitle,
  memory: TEXT.memoryTitle,
  clock: TEXT.clockTitle,
  connection: TEXT.connectionTitle,
}

function itemTitle(id: ItemId): string {
  return ITEM_TITLES[id]
}

function panelMainText(itemId: ItemId, data: PanelData): string {
  if (itemId === 'connection') return connectionStatusText(data.offline, data.config.keepLastWhileOffline)
  if (itemId === 'clock') return formatClockTime(data.now, false)
  if (data.snapshot === null) return '—'
  if (itemId === 'git') return gitSummaryLabel(data.snapshot)
  if (itemId === 'cpu') return cpuValueText(data.snapshot)
  if (itemId === 'session') return formatDuration(Math.max(0, data.now - data.snapshot.session.createdAt))
  return data.snapshot.system.memUsedPct + '%'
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
