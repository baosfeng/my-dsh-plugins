// ── view: Memory settings tab（三个 tab：全局记忆 / 全局提示词 / Agent 记忆）──
// 跨 part 引用（strings/utils/api/view-rows/rows/prompts）由拼接作用域解析，
// 无需 require——浏览器 ModuleLoader 不支持 factory 内相对路径 require。
// 项目记忆 tab 已移除：项目层面的记忆归「Agent 记忆」的 projects/<id>/，
// 那套每轮注入、有独立工具，两套并存只会让 agent 在「项目记忆」上选错。

/** 记忆数据类型（只剩全局一套）。 */
interface MemoryData {
  global: Required<MemoryValue>
}

/** 当前 tab。 */
type TabId = 'global' | 'prompts' | 'agent'

/** 同一会话的在飞请求（模块级：跨渲染共享，面板重复挂载/重渲染不会重复请求记忆端点）。 */
const inflightMemory = new Map<string, Promise<MemoryData>>()

/** 取一次全局记忆；已有在飞请求则复用（幂等读）。 */
function fetchMemoryOnce(): Promise<MemoryData> {
  const key = 'global'
  const existing = inflightMemory.get(key)
  if (existing !== undefined) return existing
  const promise = fetchMemory('global').then((global) => ({ global }))
  inflightMemory.set(key, promise)
  const clear = (): void => {
    if (inflightMemory.get(key) === promise) inflightMemory.delete(key)
  }
  promise.then(clear).catch(clear)
  return promise
}

/** 根视图 props（状态 + 动作；渲染逻辑抽到 renderMemoryRoot，守住函数行数门禁）。 */
interface MemoryRootProps {
  tab: TabId
  agent: AgentMemoryState
  data: MemoryData | null
  loading: boolean
  error: 'load' | 'save' | null
  saved: boolean
  draft: string
  editing: EditingState | null
  confirming: ConfirmingState | null
  expanded: Set<string>
  sortOrder: 'desc' | 'asc'
  entryLimit: number
  promptsProps: Parameters<typeof PromptsBlock>[0]
  commit: (confirm: ConfirmingState) => void
  reload: () => void
  setTab: (next: TabId) => void
  setDraft: React.Dispatch<React.SetStateAction<string>>
  setEditing: React.Dispatch<React.SetStateAction<EditingState | null>>
  setConfirming: React.Dispatch<React.SetStateAction<ConfirmingState | null>>
  setExpanded: React.Dispatch<React.SetStateAction<Set<string>>>
  setSortOrder: React.Dispatch<React.SetStateAction<'desc' | 'asc'>>
}

function MemoryView(): ReactNode {
  const [tab, setTab] = useState<TabId>('global')
  const [data, setData] = useState<MemoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<'load' | 'save' | null>(null)
  const [saved, setSaved] = useState(false)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [confirming, setConfirming] = useState<ConfirmingState | null>(null)
  const [expanded, setExpanded] = useState(() => new Set<string>())
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [entryLimit, setEntryLimit] = useState(DEFAULT_ENTRY_LIMIT)
  const actions = createActions({ setData, setLoading, setError, setSaved })
  // 提示词数据（独立端点）：计数用于 tab 徽标，列表在提示词 tab 内渲染。
  const promptsProps = usePromptsBlockProps()
  // agent 记忆（issue #502）：独立端点，独立写入语义（无需 confirmed）。
  const agent = useAgentMemoryState()

  // 空依赖数组 = 只在挂载时拉一次配置与记忆。
  useEffect(() => {
    fetchConfig()
      .then((value) => setEntryLimit(value.maxEntryLength))
      .catch(() => {})
    actions.load()
  }, [])

  const commit = createCommitHandler({ data, setData, setSaved, setError, setDraft, setEditing, setConfirming })
  return renderMemoryRoot({
    tab,
    agent,
    data,
    loading,
    error,
    saved,
    draft,
    editing,
    confirming,
    expanded,
    sortOrder,
    entryLimit,
    promptsProps,
    commit,
    reload: () => actions.load(),
    setTab: (next: TabId) => {
      setTab(next)
      setEditing(null)
      setConfirming(null)
    },
    setDraft,
    setEditing,
    setConfirming,
    setExpanded,
    setSortOrder,
  })
}

/** 渲染根视图：tab 栏 + 当前 tab 内容 + 状态行 + 居中确认弹层。 */
function renderMemoryRoot(props: MemoryRootProps): ReactNode {
  const counts = {
    global: props.data === null ? 0 : props.data.global.items.length,
    agent: activeEntriesOf(props.agent.groups).length,
    prompts: props.promptsProps.items.length,
  }
  return createElement(
    'div',
    { className: 'dsh-my-memory-root' },
    createElement(TabBar, { tab: props.tab, counts, onTab: props.setTab }),
    createElement(
      'div',
      { className: 'dsh-my-memory-body' },
      props.error === null ? null : createElement(ErrorBanner, { kind: props.error, onRetry: props.reload }),
      renderTabContent(props),
      props.saved
        ? createElement(
            'div',
            { className: 'dsh-my-memory-status dsh-my-memory-saved' },
            icon.check(14),
            strings.saved(),
          )
        : null,
    ),
    props.confirming === null
      ? null
      : createElement(ConfirmPanel, {
          confirm: props.confirming,
          entryLimit: props.entryLimit,
          onCancel: () => props.setConfirming(null),
          onOk: () => props.commit(props.confirming as ConfirmingState),
        }),
  )
}

/** 当前 tab 的内容：加载态 / 记忆分区 / 提示词 tab。 */
function renderTabContent(props: MemoryRootProps): ReactNode {
  if (props.loading) {
    return createElement(
      'div',
      { className: 'dsh-my-memory-status dsh-my-memory-loading' },
      createElement('span', { className: 'dsh-my-memory-spinner' }),
      strings.loading(),
    )
  }
  if (props.tab === 'agent') return createElement(AgentMemoryPanel, { ...props.agent })
  if (props.data === null) return null
  if (props.tab === 'prompts') return createElement(PromptsTab, props.promptsProps)
  return createElement(ScopePanel, {
    data: props.data.global,
    draft: props.draft,
    order: props.sortOrder,
    editing: props.editing,
    expanded: props.expanded,
    entryLimit: props.entryLimit,
    onDraft: (value: string) => props.setDraft(value),
    onEdit: (id: string, desc: string) => props.setEditing({ id, desc }),
    onEditDesc: (value: string) => props.setEditing(props.editing === null ? null : { ...props.editing, desc: value }),
    onCancelEdit: () => props.setEditing(null),
    onConfirm: (confirm: ConfirmingState) => props.setConfirming(confirm),
    onToggle: (key: string) =>
      props.setExpanded((prev) => {
        const next = new Set(prev)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      }),
    onSort: () => props.setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc')),
  })
}

/** 三个 tab 的分段控件（计数徽标直接标在 tab 上）。 */
function TabBar({
  tab,
  counts,
  onTab,
}: {
  tab: TabId
  counts: { global: number; prompts: number; agent: number }
  onTab: (next: TabId) => void
}): ReactNode {
  const tabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'global', label: strings.globalSection(), count: counts.global },
    { id: 'prompts', label: strings.promptsSection(), count: counts.prompts },
    { id: 'agent', label: strings.agentMemorySection(), count: counts.agent },
  ]
  return createElement(
    'div',
    { className: 'dsh-my-memory-tabs', role: 'tablist', 'aria-label': strings.title() },
    tabs.map((item) =>
      createElement(
        'button',
        {
          key: item.id,
          role: 'tab',
          className: `dsh-my-memory-tab${tab === item.id ? ' is-active' : ''}`,
          'aria-selected': tab === item.id,
          'aria-label': item.label,
          onClick: () => onTab(item.id),
        },
        item.label,
        createElement('span', { className: 'dsh-my-memory-tab-count' }, item.count),
      ),
    ),
  )
}

/** 记忆分区 props（类型抽到函数外，避免内联签名撑大函数行数）。 */
interface ScopePanelProps {
  data: Required<MemoryValue>
  draft: string
  order: 'desc' | 'asc'
  editing: EditingState | null
  expanded: Set<string>
  entryLimit: number
  onDraft: (value: string) => void
  onEdit: (id: string, desc: string) => void
  onEditDesc: (value: string) => void
  onCancelEdit: () => void
  onConfirm: (confirm: ConfirmingState) => void
  onToggle: (key: string) => void
  onSort: () => void
}

/** 全局记忆分区：说明行 + 排序 + 列表 + 新增输入区。 */
function ScopePanel(props: ScopePanelProps): ReactNode {
  const { data, draft, order, entryLimit } = props
  const items = sortMemories(data.items, order)
  const rows = buildRows(
    items,
    props.editing,
    props.onEdit,
    props.onEditDesc,
    props.onCancelEdit,
    props.onConfirm,
    props.expanded,
    props.onToggle,
    entryLimit,
  )
  return createElement(
    'section',
    { className: 'dsh-my-memory-section' },
    createElement(
      'div',
      { className: 'dsh-my-memory-note-row' },
      createElement('p', { className: 'dsh-my-memory-note' }, strings.globalNote()),
      createElement(SortToggle, { order, onSort: props.onSort }),
    ),
    rows.length === 0
      ? createElement(EmptyState, { hint: undefined })
      : createElement('div', { className: 'dsh-my-memory-list' }, rows),
    createElement(AddBar, {
      value: draft,
      entryLimit,
      onChange: props.onDraft,
      onAdd: () => props.onConfirm({ kind: 'add', desc: draft, category: 'fact' }),
    }),
  )
}

/** 提示词 tab：独立数据源，与记忆状态机零耦合。 */
function PromptsTab(props: Parameters<typeof PromptsBlock>[0]): ReactNode {
  return createElement(PromptsBlock, props)
}

/** Load-failure banner with a retry entry; write-failure banner without. */
function ErrorBanner({ kind, onRetry }: { kind: 'load' | 'save'; onRetry: () => void }): ReactNode {
  if (kind === 'load') {
    return createElement(
      'div',
      { className: 'dsh-my-memory-error' },
      strings.loadError(),
      createElement(
        ui.Button,
        {
          variant: 'outline',
          size: 'sm',
          onClick: onRetry,
          icon: createElement(ui.IconRefreshOutline14),
        },
        strings.retry(),
      ),
    )
  }
  return kind === 'save' ? createElement('div', { className: 'dsh-my-memory-error' }, strings.saveFailed()) : null
}

/** 一次确认后的写操作（新增 / 编辑 / 删除）走同一个写端点。 */
function sendConfirmedWrite(confirm: ConfirmingState): Promise<Required<MemoryValue>> {
  return writeMemory({ action: confirm.kind, id: confirm.id, desc: confirm.desc })
}

/** One confirmed write (add / update / delete) → POST + refresh the scope. */
function createCommitHandler({
  data,
  setData,
  setSaved,
  setError,
  setDraft,
  setEditing,
  setConfirming,
}: {
  data: MemoryData | null
  setData: React.Dispatch<React.SetStateAction<MemoryData | null>>
  setSaved: React.Dispatch<React.SetStateAction<boolean>>
  setError: React.Dispatch<React.SetStateAction<'load' | 'save' | null>>
  setDraft: React.Dispatch<React.SetStateAction<string>>
  setEditing: React.Dispatch<React.SetStateAction<EditingState | null>>
  setConfirming: React.Dispatch<React.SetStateAction<ConfirmingState | null>>
}) {
  return (confirm: ConfirmingState) => {
    setSaved(false)
    setError(null)
    sendConfirmedWrite(confirm)
      .then((value) => {
        setSaved(true)
        setDraft('')
        setEditing(null)
        setConfirming(null)
        setData({ global: value })
      })
      .catch(() => setError('save'))
  }
}

// 导出给 apply.ts 使用
