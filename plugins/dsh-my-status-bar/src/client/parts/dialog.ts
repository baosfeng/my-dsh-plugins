// ── dialog：CSS anchor 弹层状态（Escape / 外部点击关闭，portal 到 body）──
let dialogCounter = 0

function containsNode(ref: { current: unknown }, target: EventTarget | null): boolean {
  if (target === null) return false
  const el = ref.current as { contains?: (node: unknown) => boolean } | null
  if (el === null || el === undefined || typeof el.contains !== 'function') return false
  return el.contains(target)
}

function useDialog(): DialogState {
  const [open, setOpen] = useState(false)
  const ids = useState(() => {
    dialogCounter += 1
    return { panelId: 'my-status-bar-panel-' + dialogCounter, anchorName: '--dsh-sb-anchor-' + dialogCounter }
  })[0]
  const rootRef = useRef<unknown>(null)
  const panelRef = useRef<unknown>(null)
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onOutside = (event: Event): void => {
      if (containsNode(rootRef, event.target) || containsNode(panelRef, event.target)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onOutside, true)
    document.addEventListener('click', onOutside, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onOutside, true)
      document.removeEventListener('click', onOutside, true)
    }
  }, [open])
  return { open, setOpen, rootRef, panelRef, panelId: ids.panelId, anchorName: ids.anchorName }
}
