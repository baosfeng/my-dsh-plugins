// ── panel-groups：弹层内的 Git / 系统 / 会话 / 连接分组 ─────────────────
function renderGroup(title: string, nodes: unknown[]): unknown {
  return createElement(
    'div',
    { className: 'group' },
    createElement('div', { className: 'group-title' }, title),
    ...nodes,
  )
}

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

function renderChangeList(files: GitFileEntry[]): unknown {
  const rows = files
    .slice(0, 5)
    .map((file, index) =>
      createElement(
        'li',
        { key: file.path + '-' + index },
        createElement('span', { className: badgeClass(file.status) }, file.status),
        createElement('code', { title: file.path }, file.path),
      ),
    )
  return createElement('ul', { className: 'change-list', 'aria-label': TEXT.changesAria }, ...rows)
}

function renderGitGroup(snapshot: StatusSnapshot): unknown {
  const git = snapshot.git
  if (snapshot.gitState !== 'ok' || git === null) {
    return renderGroup(TEXT.groupGit, [renderDetails([[TEXT.state, gitStateText(snapshot.gitState)]])])
  }
  const branch = git.branch !== null ? git.branch : git.detached ? TEXT.detached : 'git'
  const repo = git.repo !== '' ? git.repo : basenameOf(git.root)
  const counts = git.counts
  const rows: Array<[string, unknown]> = [
    [TEXT.repo, repo === '' ? '—' : repo],
    [TEXT.branch, branch + ' · 领先 ' + git.ahead + ' / 落后 ' + git.behind],
    [
      TEXT.changeStats,
      '修改 ' +
        counts.modified +
        ' · 新增 ' +
        counts.added +
        ' · 删除 ' +
        counts.deleted +
        ' · 未跟踪 ' +
        counts.untracked,
    ],
  ]
  const nodes: unknown[] = [renderDetails(rows)]
  if (git.files.length > 0) nodes.push(renderChangeList(git.files))
  return renderGroup(TEXT.groupGit, nodes)
}

function renderSystemGroup(snapshot: StatusSnapshot, config: StatusBarConfig): unknown {
  const system = snapshot.system
  const rows: Array<[string, unknown]> = []
  if (isEnabled(config, 'cpu')) rows.push([TEXT.cpu, cpuValueText(snapshot)])
  if (isEnabled(config, 'memory')) {
    rows.push([TEXT.memory, formatBytes(system.memUsedBytes) + ' · ' + system.memUsedPct + '%'])
  }
  const load = system.load1 === null ? '' : ' · 负载 ' + formatLoad(system.load1)
  rows.push([TEXT.platform, platformLabel(system.platform) + load])
  return renderGroup(TEXT.groupSystem, [renderDetails(rows)])
}

function renderSessionGroup(snapshot: StatusSnapshot, config: StatusBarConfig, now: number): unknown {
  const rows: Array<[string, unknown]> = []
  const showSession = isEnabled(config, 'session')
  if (showSession) {
    const session = snapshot.session
    rows.push([TEXT.duration, formatDuration(Math.max(0, now - session.createdAt))])
    rows.push([TEXT.startedAt, formatStartTime(session.createdAt, now)])
    rows.push([TEXT.sessionId, session.id])
    const workspace = basenameOf(session.cwd)
    rows.push([TEXT.workspace, workspace === '' ? '—' : workspace])
  }
  if (isEnabled(config, 'clock')) rows.push([TEXT.currentTime, formatClockTime(now, true)])
  return renderGroup(showSession ? TEXT.groupSession : TEXT.groupTime, [renderDetails(rows)])
}

function connectionStatusText(offline: boolean, keepLast: boolean): string {
  if (!offline) return TEXT.online
  return keepLast ? TEXT.offlineReconnecting : TEXT.offlineNoRetain
}

function hasRetainedData(snapshot: StatusSnapshot | null, offline: boolean, config: StatusBarConfig): boolean {
  return snapshot !== null && (!offline || config.keepLastWhileOffline)
}

function renderConnectionGroup(
  snapshot: StatusSnapshot | null,
  offline: boolean,
  config: StatusBarConfig,
  note: unknown,
): unknown {
  const statusText = connectionStatusText(offline, config.keepLastWhileOffline)
  const hasData = hasRetainedData(snapshot, offline, config)
  const lastUpdated = hasData && snapshot !== null ? formatClockTime(snapshot.sampledAt, true) : '—'
  const interval = Math.round(config.pollMs / 1000) + 's' + (offline ? TEXT.pausedSuffix : '')
  const statusNode = createElement(
    'span',
    { className: 'status-inline' },
    createElement('span', { className: offline ? 'dot warn' : 'dot ok' }),
    statusText,
  )
  const nodes: unknown[] = [
    renderDetails([
      [TEXT.state, statusNode],
      [TEXT.lastUpdated, lastUpdated],
      [TEXT.interval, interval],
    ]),
  ]
  if (note !== null && note !== undefined) nodes.push(note)
  return renderGroup(TEXT.groupConnection, nodes)
}
