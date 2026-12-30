// ── settings：设置分区「状态栏」（settings.section，内容区约 860×700）──
function renderSettingsHead(): unknown {
  return createElement(
    'div',
    { className: 'settings-head' },
    createElement(
      'div',
      { className: 'settings-title-row' },
      createElement(
        'div',
        null,
        createElement('h3', { className: 'settings-title' }, TEXT.title),
        createElement('p', { className: 'settings-sub' }, TEXT.settingsSub),
      ),
      createElement('span', { className: 'settings-badge' }, TEXT.badge),
    ),
  )
}

function renderIntervalRow(pollMs: number, onPoll: BehaviorHandlers['onPoll']): unknown {
  const buttons = POLL_OPTIONS.map((option) =>
    createElement(
      'button',
      {
        key: option,
        type: 'button',
        role: 'radio',
        'aria-checked': pollMs === option,
        'data-interval': option,
        onClick: () => onPoll(option),
      },
      POLL_LABELS[option],
    ),
  )
  return createElement(
    'div',
    { className: 'field-row' },
    createElement(
      'div',
      { className: 'field-text' },
      createElement('div', { className: 'field-name' }, TEXT.intervalName),
      createElement('div', { className: 'field-sub' }, TEXT.intervalSub),
    ),
    createElement('div', { className: 'segmented', role: 'radiogroup', 'aria-label': TEXT.intervalName }, ...buttons),
  )
}

function renderModeRow(mode: DisplayMode, onMode: BehaviorHandlers['onMode']): unknown {
  const options: Array<[DisplayMode, string]> = [
    ['full', TEXT.modeFull],
    ['compact', TEXT.modeCompact],
  ]
  const buttons = options.map(([value, label]) =>
    createElement(
      'button',
      {
        key: value,
        type: 'button',
        role: 'radio',
        'aria-checked': mode === value,
        'data-mode': value,
        onClick: () => onMode(value),
      },
      label,
    ),
  )
  return createElement(
    'div',
    { className: 'field-row' },
    createElement(
      'div',
      { className: 'field-text' },
      createElement('div', { className: 'field-name' }, TEXT.modeName),
      createElement('div', { className: 'field-sub' }, TEXT.modeSub),
    ),
    createElement('div', { className: 'segmented', role: 'radiogroup', 'aria-label': TEXT.modeName }, ...buttons),
  )
}

function renderKeepRow(value: boolean, onKeep: BehaviorHandlers['onKeep']): unknown {
  return createElement(
    'div',
    { className: 'field-row' },
    createElement(
      'div',
      { className: 'field-text' },
      createElement('div', { className: 'field-name' }, TEXT.keepName),
      createElement('div', { className: 'field-sub' }, TEXT.keepSub),
    ),
    createElement('button', {
      type: 'button',
      className: 'switch',
      role: 'switch',
      'aria-checked': value,
      'aria-label': TEXT.keepName,
      onClick: () => onKeep(!value),
    }),
  )
}

function renderBehaviorCard(config: StatusBarConfig, handlers: BehaviorHandlers): unknown {
  return createElement(
    'div',
    { className: 'settings-card' },
    renderIntervalRow(config.pollMs, handlers.onPoll),
    renderModeRow(config.mode, handlers.onMode),
    renderKeepRow(config.keepLastWhileOffline, handlers.onKeep),
  )
}

function renderSettingsFoot(state: ConfigStoreState, onReset: () => void): unknown {
  let text: string = TEXT.saveSaved
  let dotClass = 'dot ok'
  let stateClass = 'save-state is-bump'
  if (state.saving) {
    text = TEXT.saving
    dotClass = 'dot'
    stateClass = 'save-state'
  } else if (state.saveState === 'error') {
    text = TEXT.saveFailed
    dotClass = 'dot warn'
    stateClass = 'save-state is-error'
  } else if (state.loadError !== '' && !state.loaded) {
    text = TEXT.loadFailed
    dotClass = 'dot warn'
    stateClass = 'save-state is-error'
  }
  return createElement(
    'div',
    { className: 'settings-foot' },
    createElement(
      'div',
      {
        className: stateClass,
        role: 'status',
        'aria-live': 'polite',
        title: state.saveError || state.loadError || text,
      },
      createElement('span', { className: dotClass }),
      createElement('span', null, text),
    ),
    createElement('button', { type: 'button', className: 'ghost-btn', onClick: onReset }, TEXT.reset),
  )
}

function StatusBarSettings(): unknown {
  const configState = useConfigState()
  const runtime = useRuntimeState()
  const config = configState.config
  const now = useNow(isEnabled(config, 'clock'), runtime.receivedAt)
  const itemHandlers: ItemHandlers = {
    onToggle: (id) => {
      const items = config.items.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
      commitConfig({ ...config, items })
    },
    onMove: (id, delta) => {
      const items = moveConfigItem(config.items, id, delta)
      if (items !== null) commitConfig({ ...config, items })
    },
  }
  const behaviorHandlers: BehaviorHandlers = {
    onPoll: (pollMs) => {
      if (pollMs !== config.pollMs) commitConfig({ ...config, pollMs })
    },
    onMode: (mode) => {
      if (mode !== config.mode) commitConfig({ ...config, mode })
    },
    onKeep: (value) => {
      if (value !== config.keepLastWhileOffline) commitConfig({ ...config, keepLastWhileOffline: value })
    },
  }
  return createElement(
    'div',
    { 'data-dsh-status-bar': 'settings' },
    createElement(
      'div',
      { className: 'settings-frame' },
      renderSettingsHead(),
      createElement(
        'div',
        { className: 'settings-scroll' },
        renderItemsCard(config, runtime, now, itemHandlers),
        renderBehaviorCard(config, behaviorHandlers),
        renderSettingsFoot(configState, resetConfigToDefault),
      ),
    ),
  )
}
