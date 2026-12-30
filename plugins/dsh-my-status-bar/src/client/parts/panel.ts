// ── panel：统一详情弹层（标题行 / 分组 / 离线提示 / 底栏）──────────────
function mainReadout(snapshot: StatusSnapshot | null, config: StatusBarConfig, now: number): string {
  if (snapshot === null) return TEXT.title
  if (isEnabled(config, 'git')) return gitSummaryLabel(snapshot)
  if (isEnabled(config, 'cpu')) return TEXT.cpu + ' ' + cpuValueText(snapshot)
  if (isEnabled(config, 'memory')) return TEXT.memory + ' ' + snapshot.system.memUsedPct + '%'
  if (isEnabled(config, 'session')) {
    return formatDuration(Math.max(0, now - snapshot.session.createdAt))
  }
  if (isEnabled(config, 'clock')) return formatClockTime(now, false)
  return TEXT.title
}

function renderOfflineNote(snapshot: StatusSnapshot | null, offline: boolean, keepLast: boolean): unknown {
  if (!offline) return null
  if (snapshot !== null && keepLast) {
    const when = formatClockTime(snapshot.sampledAt, false)
    return createElement(
      'p',
      { className: 'offline-note' },
      TEXT.offlineNoteRetainPrefix + when + TEXT.offlineNoteRetainSuffix,
    )
  }
  if (!keepLast) return createElement('p', { className: 'offline-note' }, TEXT.offlineNoteNoRetain)
  return createElement('p', { className: 'offline-note' }, TEXT.offlineNoteNoData)
}

function panelTitleNode(
  snapshot: StatusSnapshot | null,
  offline: boolean,
  config: StatusBarConfig,
  now: number,
): unknown {
  if (!offline) return createElement('span', { className: 'title-value' }, mainReadout(snapshot, config, now))
  const label = config.keepLastWhileOffline ? TEXT.offlineReconnecting : TEXT.offlineNoRetain
  return createElement(
    'span',
    { className: 'title-value is-warn' },
    createElement('span', { className: 'dot warn' }),
    label,
  )
}

function systemGroupEnabled(config: StatusBarConfig): boolean {
  return isEnabled(config, 'cpu') || isEnabled(config, 'memory')
}

function sessionGroupEnabled(config: StatusBarConfig): boolean {
  return isEnabled(config, 'session') || isEnabled(config, 'clock')
}

function panelGroups(
  snapshot: StatusSnapshot | null,
  offline: boolean,
  config: StatusBarConfig,
  now: number,
): unknown[] {
  const groups: unknown[] = []
  if (!hasRetainedData(snapshot, offline, config) || snapshot === null) return groups
  if (isEnabled(config, 'git')) groups.push(renderGitGroup(snapshot))
  if (systemGroupEnabled(config)) groups.push(renderSystemGroup(snapshot, config))
  if (sessionGroupEnabled(config)) groups.push(renderSessionGroup(snapshot, config, now))
  return groups
}

function panelFoot(onCustomize: (() => void) | null): unknown {
  if (onCustomize === null) return null
  return createElement(
    'div',
    { className: 'panel-foot' },
    createElement('button', { className: 'ghost-btn', type: 'button', onClick: onCustomize }, TEXT.customize),
  )
}

function StatusBarPanel(props: PanelProps): unknown {
  const { snapshot, offline, config, now, panelRef, panelId, anchorName, onCustomize } = props
  const keepLast = config.keepLastWhileOffline
  const groups = panelGroups(snapshot, offline, config, now)
  const note = renderOfflineNote(snapshot, offline, keepLast)
  groups.push(renderConnectionGroup(snapshot, offline, config, note))
  const panel = createElement(
    'div',
    {
      ref: panelRef,
      id: panelId,
      role: 'dialog',
      'aria-label': TEXT.panelAria,
      className: 'panel',
      style: { positionAnchor: anchorName },
    },
    createElement(
      'div',
      { className: 'panel-title' },
      createElement('span', { className: 'title-label' }, statusBarIcon(), createElement('span', null, TEXT.title)),
      panelTitleNode(snapshot, offline, config, now),
    ),
    createElement('div', { className: 'title-rule' }),
    ...groups,
    panelFoot(onCustomize),
  )
  return createPortal(createElement('div', { 'data-dsh-status-bar': 'panel' }, panel), document.body)
}
