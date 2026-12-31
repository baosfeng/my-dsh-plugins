// ── icons：状态栏 / 各显示项的内联 SVG（14px，1.4 描边）─────────────
function iconFrame(...children: unknown[]): unknown {
  return createElement(
    'svg',
    {
      className: 'ic',
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '1.4',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
    ...children,
  )
}

function gitIcon(): unknown {
  return iconFrame(
    createElement('circle', { cx: 5, cy: 4, r: 1.6 }),
    createElement('circle', { cx: 5, cy: 12, r: 1.6 }),
    createElement('circle', { cx: 11, cy: 6.5, r: 1.6 }),
    createElement('path', { d: 'M5 5.6v4.8M11 8.1c0 2-2 2.3-4.2 2.6' }),
  )
}

function cpuIcon(): unknown {
  return iconFrame(
    createElement('rect', { x: 4, y: 4, width: 8, height: 8, rx: 1.5 }),
    createElement('path', { d: 'M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2' }),
  )
}

function sessionIcon(): unknown {
  return iconFrame(
    createElement('circle', { cx: 8, cy: 8.8, r: 5.2 }),
    createElement('path', { d: 'M8 5.8v3l2 1.2M6.2 1.8h3.6' }),
  )
}

function memoryIcon(): unknown {
  return iconFrame(
    createElement('rect', { x: 2, y: 4, width: 12, height: 8, rx: 1.5 }),
    createElement('path', { d: 'M5 6.5v3M8 6.5v3M11 6.5v3' }),
  )
}

function clockIcon(): unknown {
  return iconFrame(createElement('circle', { cx: 8, cy: 8, r: 5.8 }), createElement('path', { d: 'M8 4.6V8l2.2 1.4' }))
}

function connectionIcon(): unknown {
  return iconFrame(
    createElement('path', { d: 'M3 6.5a7 7 0 0 1 10 0M5.2 9.1a4.4 4.4 0 0 1 5.6 0' }),
    createElement('circle', { cx: 8, cy: 11.8, r: 1 }),
  )
}

function diskIcon(): unknown {
  return iconFrame(
    createElement('rect', { x: 2, y: 3, width: 12, height: 10, rx: 2 }),
    createElement('path', { d: 'M2 9h12M11 6.5h1' }),
  )
}

function batteryIcon(): unknown {
  return iconFrame(
    createElement('rect', { x: 2, y: 5, width: 11, height: 6, rx: 1.5 }),
    createElement('path', { d: 'M14 7v2M4 7v2M6 7v2M8 7v2' }),
  )
}

function networkIcon(): unknown {
  return iconFrame(createElement('path', { d: 'M8 3v10M8 3L5.5 5.5M8 3l2.5 2.5M8 13l-2.5-2.5M8 13l2.5 2.5' }))
}

function statusIcon(id: ItemId): unknown {
  if (id === 'git') return gitIcon()
  if (id === 'cpu') return cpuIcon()
  if (id === 'session') return sessionIcon()
  if (id === 'memory') return memoryIcon()
  if (id === 'clock') return clockIcon()
  if (id === 'connection') return connectionIcon()
  if (id === 'disk') return diskIcon()
  if (id === 'battery') return batteryIcon()
  return networkIcon()
}
