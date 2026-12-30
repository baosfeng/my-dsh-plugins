// ── settings-items：显示项列表行（图标 / 名称 / 预览 / 排序 / 开关）─────
interface ItemMeta {
  id: ItemId
  name: string
  sub: string
}

const ITEM_META: ItemMeta[] = [
  { id: 'git', name: TEXT.gitName, sub: TEXT.gitSub },
  { id: 'cpu', name: TEXT.cpuName, sub: TEXT.cpuSub },
  { id: 'session', name: TEXT.sessionName, sub: TEXT.sessionSub },
  { id: 'memory', name: TEXT.memoryName, sub: TEXT.memorySub },
  { id: 'clock', name: TEXT.clockName, sub: TEXT.clockSub },
  { id: 'connection', name: TEXT.connectionName, sub: TEXT.connectionSub },
]

function itemMetaOf(id: ItemId): ItemMeta {
  const found = ITEM_META.find((entry) => entry.id === id)
  return found !== undefined ? found : { id, name: id, sub: '' }
}

function previewOf(id: ItemId, runtime: RuntimeState, now: number): string {
  const snapshot = runtime.snapshot
  if (id === 'clock') return formatClockTime(now, false)
  if (id === 'connection') {
    if (runtime.offline) return TEXT.offlineReconnecting
    return snapshot !== null ? TEXT.online : '—'
  }
  if (snapshot === null) return '—'
  if (id === 'git') return gitSummaryLabel(snapshot)
  if (id === 'cpu') return TEXT.cpu + ' ' + cpuValueText(snapshot)
  if (id === 'session') return formatDuration(Math.max(0, now - snapshot.session.createdAt))
  return TEXT.memory + ' ' + snapshot.system.memUsedPct + '%'
}

function moveConfigItem(items: ConfigItem[], id: ItemId, delta: number): ConfigItem[] | null {
  const index = items.findIndex((item) => item.id === id)
  const target = index + delta
  if (index < 0 || target < 0 || target >= items.length) return null
  const next = items.slice()
  const moved = next[index]
  next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

function renderItemRow(
  item: ConfigItem,
  index: number,
  total: number,
  preview: string,
  handlers: ItemHandlers,
): unknown {
  const meta = itemMetaOf(item.id)
  const upDisabled = index === 0
  const downDisabled = index === total - 1
  return createElement(
    'li',
    {
      key: item.id,
      className: 'item-row',
      'data-item': item.id,
      'data-enabled': item.enabled ? 'true' : 'false',
    },
    createElement('span', { className: 'item-icon' }, statusIcon(item.id)),
    createElement(
      'span',
      { className: 'item-text' },
      createElement('span', { className: 'item-name' }, meta.name),
      createElement('span', { className: 'item-sub' }, meta.sub),
    ),
    createElement('span', { className: 'item-preview' }, preview),
    createElement(
      'span',
      { className: 'item-order' },
      createElement(
        'button',
        {
          type: 'button',
          className: 'icon-btn',
          'data-move': 'up',
          'aria-label': '上移 ' + meta.name,
          disabled: upDisabled,
          onClick: () => handlers.onMove(item.id, -1),
        },
        '↑',
      ),
      createElement(
        'button',
        {
          type: 'button',
          className: 'icon-btn',
          'data-move': 'down',
          'aria-label': '下移 ' + meta.name,
          disabled: downDisabled,
          onClick: () => handlers.onMove(item.id, 1),
        },
        '↓',
      ),
    ),
    createElement('button', {
      type: 'button',
      className: 'switch',
      role: 'switch',
      'aria-checked': item.enabled,
      'aria-label': '显示 ' + meta.name,
      onClick: () => handlers.onToggle(item.id),
    }),
  )
}

function renderItemsCard(config: StatusBarConfig, runtime: RuntimeState, now: number, handlers: ItemHandlers): unknown {
  const rows = config.items.map((item, index) =>
    renderItemRow(item, index, config.items.length, previewOf(item.id, runtime, now), handlers),
  )
  return createElement(
    'div',
    { className: 'settings-card' },
    createElement(
      'div',
      { className: 'card-head' },
      createElement('h4', null, TEXT.itemsHead),
      createElement('span', { className: 'card-hint' }, TEXT.itemsHint),
    ),
    createElement('ul', { className: 'item-list' }, ...rows),
  )
}
