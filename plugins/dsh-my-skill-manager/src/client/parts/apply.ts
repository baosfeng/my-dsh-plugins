// ── plugin body ───────────────────────────────────────────────────────
// 零第三方依赖：面板挂在官方 slots 扩展点（设置 → 插件 → Skill 管理），
// 不依赖 dsh-better-sidebar。slots 服务经 ctx.inject 等就绪后注册——服务确实
// 缺省时静默跳过（不注册 tab，server 端禁用能力不受影响）。
exports.apply = function apply(ctx: ClientContext): void {
  // 样式只做一次静态注入：不能放在任何服务判定之后，否则 HMR 重建 / 服务
  // 重载会让已渲染的 tab 失去样式。disposer 只移除本 fiber 自己的 <style>。
  ctx.effect(() => {
    if (typeof document === 'undefined' || document === null || typeof document.head === 'undefined') {
      return () => {}
    }
    const style = document.createElement('style')
    style.setAttribute(STYLE_TAG, 'styles')
    style.textContent = STYLES
    document.head.appendChild(style)
    return () => {
      if (style.parentNode) style.parentNode.removeChild(style)
    }
  }, 'dsh-my-skill-manager: styles')

  attachSettingsTab(ctx)
}

/**
 * 注册设置分区（官方 slots 扩展点）。
 *
 * 0.3.0 起 client 插件首屏的 apply 可能早于 slots 服务就绪：一次性
 * `ctx.get('slots', false)` 取到 undefined 就永久放弃注册（表现为设置导航里
 * 分区静默消失、无任何报错）。改用 cordis `ctx.inject(['slots'], cb)` 等服务
 * 就绪后再注册；测试桩没有 inject 时走 else 分支直接 mount。
 */
function attachSettingsTab(ctx: ClientContext): void {
  const mount = (scope: ClientContext): void => {
    const slots = scope.get('slots', false) as SlotsService | undefined
    if (slots === undefined) return
    scope.effect(
      () =>
        slots.inject('settings.section', () =>
          slots.register(
            {
              name: 'settings.section',
              id: 'my-skill-manager',
              order: 90,
              // label 用 thunk：宿主每次投影重读，切语言无需重新注册。
              label: () => strings.title(),
            },
            SkillManagerView,
          ),
        ),
      'dsh-my-skill-manager: settings tab registration',
    )
  }
  if (typeof ctx.inject === 'function') ctx.inject(['slots'], mount)
  else mount(ctx)
}
