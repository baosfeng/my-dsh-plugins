// ── panel-groups：各独立面板的 details 内容（每项只含自身数据）────────
function renderDetails(rows: Array<[string, unknown]>): unknown {
  const children: unknown[] = []
  for (const [label, value] of rows) {
    children.push(createElement('dt', { key: 'dt-' + label }, label))
    children.push(createElement('dd', { key: 'dd-' + label }, value))
  }
  return createElement('dl', { className: 'details' }, ...children)
}

function badgeClass(status: string): string {
  if (status === 'M') return 'badge badge-m'
  if (status === 'A') return 'badge badge-a'
  if (status === 'D') return 'badge badge-d'
  return 'badge'
}

function renderChangeList(git: GitInfo): unknown {
  const shown = git.files.slice(0, 5)
  const rows: unknown[] = shown.map((file, index) =>
    createElement(
      'li',
      { key: file.path + '-' + index },
      createElement('span', { className: badgeClass(file.status) }, file.status),
      createElement('code', { title: file.path }, file.path),
    ),
  )
  const more = Math.max(0, git.counts.total - shown.length)
  if (more > 0) {
    rows.push(
      createElement(
        'li',
        { key: 'more', className: 'change-more' },
        TEXT.moreFilesPrefix + more + TEXT.moreFilesSuffix,
      ),
    )
  }
  return createElement('ul', { className: 'change-list', 'aria-label': TEXT.changesAria }, ...rows)
}

function lastUpdatedText(snapshot: StatusSnapshot | null, offline: boolean, config: StatusBarConfig): string {
  if (!hasRetainedData(snapshot, offline, config) || snapshot === null) return '—'
  return formatClockTime(snapshot.sampledAt, true)
}

function changeStatsText(counts: GitCounts): string {
  return (
    '修改 ' +
    counts.modified +
    ' · 新增 ' +
    counts.added +
    ' · 删除 ' +
    counts.deleted +
    ' · 未跟踪 ' +
    counts.untracked +
    ' · 暂存 ' +
    counts.staged +
    ' · 未暂存 ' +
    counts.unstaged
  )
}

function gitStateContent(snapshot: StatusSnapshot, lastUpdated: string): unknown[] {
  const stateText = snapshot.gitState === 'ok' ? TEXT.gitUnavailable : gitStateText(snapshot.gitState)
  return [
    renderDetails([
      [TEXT.state, stateText],
      [TEXT.lastUpdated, lastUpdated],
    ]),
  ]
}

function gitHeaderRows(git: GitInfo): Array<[string, unknown]> {
  const branch = git.branch !== null ? git.branch : git.detached ? TEXT.detached : 'git'
  const repo = git.repo !== '' ? git.repo : basenameOf(git.root)
  const rows: Array<[string, unknown]> = [
    [TEXT.repo, repo === '' ? '—' : repo],
    [TEXT.branch, branch + ' · 领先 ' + git.ahead + ' / 落后 ' + git.behind],
  ]
  if (git.upstream !== null && git.upstream !== '') rows.push([TEXT.upstream, git.upstream])
  return rows
}

function gitContent(snapshot: StatusSnapshot, lastUpdated: string, now: number): unknown[] {
  const git = snapshot.git
  if (snapshot.gitState !== 'ok' || git === null) return gitStateContent(snapshot, lastUpdated)
  const rows = gitHeaderRows(git)
  rows.push([TEXT.changeStats, changeStatsText(git.counts)])
  rows.push([TEXT.lastCommit, formatLastCommit(git.lastCommit, now)])
  rows.push([TEXT.lastUpdated, lastUpdated])
  const nodes: unknown[] = [renderDetails(rows)]
  if (git.files.length > 0 || git.counts.total > 0) nodes.push(renderChangeList(git))
  return nodes
}

function sparklinePoints(history: number[]): string {
  const count = history.length
  if (count === 0) return ''
  return history
    .map((value, index) => {
      const x = count === 1 ? 48 : (index / (count - 1)) * 96
      const y = 22 - (Math.max(0, Math.min(100, value)) / 100) * 20
      return x.toFixed(1) + ',' + y.toFixed(1)
    })
    .join(' ')
}

function renderSparkline(history: number[]): unknown {
  if (history.length === 0) return '—'
  return createElement(
    'span',
    { className: 'sparkline' },
    createElement(
      'svg',
      {
        viewBox: '0 0 96 24',
        width: '96',
        height: '24',
        preserveAspectRatio: 'none',
        'aria-hidden': 'true',
      },
      createElement('polyline', {
        points: sparklinePoints(history),
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
    ),
  )
}

function cpuPeakText(history: number[]): string {
  if (history.length === 0) return '—'
  return Math.max(...history) + '%'
}

function cpuRows(snapshot: StatusSnapshot, lastUpdated: string): Array<[string, unknown]> {
  const system = snapshot.system
  const cores = system.cpuCount > 0 ? system.cpuCount + ' 核' : '—'
  const model = system.cpuModel !== null && system.cpuModel !== '' ? system.cpuModel : '—'
  return [
    [TEXT.cpu, cpuValueText(snapshot)],
    [TEXT.cores, cores],
    [TEXT.cpuModel, model],
    [TEXT.platform, platformLabel(system.platform)],
    [TEXT.load, formatLoads(system)],
    [TEXT.trend, renderSparkline(system.cpuHistory)],
    [TEXT.peak, cpuPeakText(system.cpuHistory)],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function sessionStatRows(stats: SessionStatsValue | null): Array<[string, unknown]> {
  if (stats === null) return []
  const rows: Array<[string, unknown]> = [[TEXT.turnsSteps, stats.turns + ' 轮 ' + stats.steps + ' 步']]
  if (stats.llmMs > 0) rows.push([TEXT.llmTime, formatStatDuration(stats.llmMs)])
  if (stats.toolMs > 0) rows.push([TEXT.toolTime, formatStatDuration(stats.toolMs)])
  if (stats.ttftSteps > 0) rows.push([TEXT.ttft, formatStatDuration(stats.ttftMs / stats.ttftSteps)])
  if (stats.decodeMs > 0 && stats.decodeTokens > 0) {
    rows.push([TEXT.outputSpeed, formatSpeed(stats.decodeTokens, stats.decodeMs)])
  }
  return rows
}

function sessionRows(
  snapshot: StatusSnapshot,
  now: number,
  lastUpdated: string,
  sessionStats: SessionStatsValue | null,
): Array<[string, unknown]> {
  const session = snapshot.session
  const workspace = basenameOf(session.cwd)
  return [
    [TEXT.duration, formatDuration(Math.max(0, now - session.createdAt))],
    [TEXT.startedAt, formatStartTime(session.createdAt, now)],
    [TEXT.sessionId, session.id],
    [TEXT.workspace, workspace === '' ? '—' : workspace],
    ...sessionStatRows(sessionStats),
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function memoryRows(snapshot: StatusSnapshot, lastUpdated: string): Array<[string, unknown]> {
  const system = snapshot.system
  const used = formatBytes(system.memUsedBytes) + ' · ' + system.memUsedPct + '%'
  const free = system.memFreeBytes === null ? '—' : formatBytes(system.memFreeBytes)
  return [
    [TEXT.used, used],
    [TEXT.free, free],
    [TEXT.total, formatBytes(system.memTotalBytes)],
    [TEXT.platform, platformLabel(system.platform)],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function clockRows(now: number, lastUpdated: string, snapshot: StatusSnapshot | null): Array<[string, unknown]> {
  const uptime = formatUptime(snapshot === null ? null : snapshot.system.uptimeSec)
  return [
    [TEXT.date, formatDate(now)],
    [TEXT.timeZone, formatTimeZone(now)],
    [TEXT.currentTime, formatClockTime(now, true)],
    [TEXT.uptime, uptime],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function diskRows(snapshot: StatusSnapshot, lastUpdated: string): Array<[string, unknown]> {
  const disk = snapshot.disk
  if (disk === null) {
    return [
      [TEXT.state, '—'],
      [TEXT.lastUpdated, lastUpdated],
    ]
  }
  return [
    [TEXT.diskUsed, formatBytes(disk.usedBytes) + ' · ' + disk.usedPct + '%'],
    [TEXT.diskFree, formatBytes(disk.freeBytes)],
    [TEXT.diskTotal, formatBytes(disk.totalBytes)],
    [TEXT.diskMount, disk.mount === '' ? '—' : disk.mount],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function batteryRows(snapshot: StatusSnapshot, lastUpdated: string): Array<[string, unknown]> {
  const battery = snapshot.battery
  if (battery === null) {
    return [
      [TEXT.state, '—'],
      [TEXT.lastUpdated, lastUpdated],
    ]
  }
  return [
    [TEXT.batteryLevel, battery.pct + '%'],
    [TEXT.batteryState, batteryStateText(battery.state)],
    [TEXT.batteryRemaining, batteryRemainingText(battery.remainingMin)],
    [TEXT.batterySource, battery.source === '' ? '—' : battery.source],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function networkRows(snapshot: StatusSnapshot, lastUpdated: string): Array<[string, unknown]> {
  const network = snapshot.network
  if (network === null) {
    return [
      [TEXT.state, '—'],
      [TEXT.lastUpdated, lastUpdated],
    ]
  }
  return [
    [TEXT.netDown, formatRate(network.rxRateBps)],
    [TEXT.netUp, formatRate(network.txRateBps)],
    [TEXT.netRx, formatBytes(network.rxBytes)],
    [TEXT.netTx, formatBytes(network.txBytes)],
    [TEXT.netIface, network.iface === '' ? '—' : network.iface],
    [TEXT.lastUpdated, lastUpdated],
  ]
}

function connectionContent(data: PanelData, lastUpdated: string): unknown[] {
  const config = data.config
  const statusText = connectionStatusText(data.offline, config.keepLastWhileOffline)
  const interval = Math.round(config.pollMs / 1000) + 's' + (data.offline ? TEXT.pausedSuffix : '')
  const statusNode = createElement(
    'span',
    { className: 'status-inline' },
    createElement('span', { className: data.offline ? 'dot warn' : 'dot ok' }),
    statusText,
  )
  const latency = data.latencyMs === null ? '—' : data.latencyMs + ' ms'
  const lastError = data.lastError === '' ? '—' : data.lastError
  return [
    renderDetails([
      [TEXT.state, statusNode],
      [TEXT.lastUpdated, lastUpdated],
      [TEXT.interval, interval],
      [TEXT.latency, latency],
      [TEXT.lastError, lastError],
      [TEXT.dataSource, TEXT.dataSourceLocal],
    ]),
  ]
}

function renderOfflineNote(snapshot: StatusSnapshot | null, offline: boolean, keepLast: boolean): unknown {
  if (!offline) return null
  if (snapshot !== null && keepLast) {
    const when = formatClockTime(snapshot.sampledAt, false)
    return createElement(
      'p',
      { className: 'offline-note', 'data-role': 'offline-note' },
      TEXT.offlineNoteRetainPrefix + when + TEXT.offlineNoteRetainSuffix,
    )
  }
  if (!keepLast) {
    return createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoRetain)
  }
  return createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoData)
}

function dataContent(itemId: ItemId, data: PanelData, lastUpdated: string): unknown[] {
  if (itemId === 'clock') return [renderDetails(clockRows(data.now, lastUpdated, data.snapshot))]
  if (data.snapshot === null) return [renderDetails([[TEXT.state, '—']])]
  if (itemId === 'git') return gitContent(data.snapshot, lastUpdated, data.now)
  if (itemId === 'cpu') return [renderDetails(cpuRows(data.snapshot, lastUpdated))]
  if (itemId === 'session') {
    return [renderDetails(sessionRows(data.snapshot, data.now, lastUpdated, data.sessionStats))]
  }
  if (itemId === 'memory') return [renderDetails(memoryRows(data.snapshot, lastUpdated))]
  if (itemId === 'disk') return [renderDetails(diskRows(data.snapshot, lastUpdated))]
  if (itemId === 'battery') return [renderDetails(batteryRows(data.snapshot, lastUpdated))]
  if (itemId === 'network') return [renderDetails(networkRows(data.snapshot, lastUpdated))]
  return [renderDetails([[TEXT.state, '—']])]
}

function renderPanelContent(itemId: ItemId, data: PanelData): unknown[] {
  const keepLast = data.config.keepLastWhileOffline
  if (itemId !== 'connection' && data.offline && !keepLast) {
    return [createElement('p', { className: 'offline-note', 'data-role': 'offline-note' }, TEXT.offlineNoteNoRetain)]
  }
  const lastUpdated = lastUpdatedText(data.snapshot, data.offline, data.config)
  const nodes = itemId === 'connection' ? connectionContent(data, lastUpdated) : dataContent(itemId, data, lastUpdated)
  const note = renderOfflineNote(data.snapshot, data.offline, keepLast)
  if (note !== null) nodes.push(note)
  return nodes
}
