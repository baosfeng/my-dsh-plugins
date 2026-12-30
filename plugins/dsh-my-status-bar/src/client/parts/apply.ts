// ── apply：插件入口（样式注入 + slots 就绪后注册 dock / 设置分区）──────
function injectStyles(): () => void {
  if (typeof document === 'undefined' || document === null || typeof document.head === 'undefined') return () => {}
  const style = document.createElement('style')
  style.setAttribute('data-dsh-my-status-bar', 'styles')
  style.textContent = STYLES
  document.head.appendChild(style)
  return () => {
    if (style.parentNode) style.parentNode.removeChild(style)
  }
}

function readConnection(ctx: ClientContext): ConnectionHandle | null {
  const raw = ctx.get('connection', false)
  return raw !== null && typeof raw === 'object' ? (raw as ConnectionHandle) : null
}

function readSettingsNavigation(ctx: ClientContext): { open?: (target: { section: string }) => void } | undefined {
  const raw = ctx.get('settingsNavigation', false)
  return raw !== null && typeof raw === 'object' ? (raw as { open?: (target: { section: string }) => void }) : undefined
}

function attachSlots(ctx: ClientContext, runtime: DockRuntime): void {
  const mount = (scope: ClientContext): void => {
    const slots = scope.get('slots', false) as SlotsService | undefined
    if (slots === undefined) return
    const DockView = (props: { sessionId?: string }): unknown =>
      createElement(StatusBarDock, { sessionId: props.sessionId, runtime })
    scope.effect(
      () =>
        slots.inject('conversation.composer.dock', () =>
          slots.register({ name: 'conversation.composer.dock', id: 'my-status-bar', order: 2 }, DockView),
        ),
      'dsh-my-status-bar: dock registration',
    )
    scope.effect(
      () =>
        slots.inject('settings.section', () =>
          slots.register(
            { name: 'settings.section', id: 'my-status-bar', order: 93, label: () => TEXT.title },
            StatusBarSettings,
          ),
        ),
      'dsh-my-status-bar: settings section',
    )
  }
  if (typeof ctx.inject === 'function') ctx.inject(['slots'], mount)
  else mount(ctx)
}

exports.apply = function apply(ctx: ClientContext): void {
  ctx.effect(() => injectStyles(), 'dsh-my-status-bar: styles')
  const resetListeners: Array<() => void> = []
  const subscribeReset = (listener: () => void): (() => void) => {
    resetListeners.push(listener)
    return () => {
      const index = resetListeners.indexOf(listener)
      if (index >= 0) resetListeners.splice(index, 1)
    }
  }
  ctx.effect(() => {
    if (typeof ctx.on !== 'function') return () => {}
    const dispose = ctx.on('connection/reset', () => {
      for (const listener of resetListeners.slice()) {
        try {
          listener()
        } catch {
          // listener errors never break connection reset fanout
        }
      }
    })
    return () => {
      if (typeof dispose === 'function') dispose()
      resetListeners.length = 0
    }
  }, 'dsh-my-status-bar: connection reset')
  const openSettings = (): boolean => {
    const nav = readSettingsNavigation(ctx)
    if (nav === undefined || typeof nav.open !== 'function') return false
    nav.open({ section: 'my-status-bar' })
    return true
  }
  const canOpenSettings = (): boolean => {
    const nav = readSettingsNavigation(ctx)
    return nav !== undefined && typeof nav.open === 'function'
  }
  attachSlots(ctx, {
    connection: readConnection(ctx),
    subscribeReset,
    openSettings,
    canOpenSettings,
  })
}
