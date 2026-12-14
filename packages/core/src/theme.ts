import type { Bridge } from './bridge'
import type { ThemeColorSlot, ThemeColors, ThemeCssOptions, Unsubscribe } from './types'

/** Closed slot list used for CSS name resolution and cleanup. */
export const THEME_COLOR_SLOTS: readonly ThemeColorSlot[] = [
  'background',
  'secondaryBackground',
  'text',
  'hint',
  'link',
  'button',
  'buttonText',
  'headerBackground',
  'accentText',
  'sectionBackground',
  'sectionHeaderText',
  'subtitle',
  'destructive',
  'separator',
  'bottomBar',
] as const

const DEFAULT_PREFIX = '--ub-theme-'

/** Telegram `themeParams` key → universal slot. */
export const TELEGRAM_THEME_PARAM_SLOTS = {
  bg_color: 'background',
  secondary_bg_color: 'secondaryBackground',
  text_color: 'text',
  hint_color: 'hint',
  link_color: 'link',
  button_color: 'button',
  button_text_color: 'buttonText',
  header_bg_color: 'headerBackground',
  accent_text_color: 'accentText',
  section_bg_color: 'sectionBackground',
  section_header_text_color: 'sectionHeaderText',
  subtitle_text_color: 'subtitle',
  destructive_text_color: 'destructive',
  section_separator_color: 'separator',
  bottom_bar_bg_color: 'bottomBar',
} as const satisfies Record<string, ThemeColorSlot>

export type TelegramThemeParams = Partial<Record<keyof typeof TELEGRAM_THEME_PARAM_SLOTS, string>>

/** Maps Telegram `themeParams` into a frozen slot snapshot. Empty values are omitted. */
export function mapTelegramThemeParams(params: TelegramThemeParams | null | undefined): ThemeColors | undefined {
  if (!params) return undefined
  const colors: ThemeColors = {}
  let found = false
  for (const [key, slot] of Object.entries(TELEGRAM_THEME_PARAM_SLOTS) as Array<
    [keyof typeof TELEGRAM_THEME_PARAM_SLOTS, ThemeColorSlot]
  >) {
    const value = params[key]
    if (typeof value === 'string' && value.length > 0) {
      colors[slot] = value
      found = true
    }
  }
  return found ? Object.freeze(colors) : undefined
}

function kebabSlot(slot: ThemeColorSlot): string {
  return slot.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)
}

function withPrefix(prefix: string | undefined, slot: ThemeColorSlot): string {
  const base = prefix ?? DEFAULT_PREFIX
  return `${base}${kebabSlot(slot)}`
}

/**
 * Resolves one CSS custom property name per theme slot.
 * First match wins: platform vars → platform prefix → top-level vars → top-level prefix → default.
 */
export function resolveThemeCssNames(
  platform: string | null | undefined,
  options?: ThemeCssOptions | boolean | null,
): Record<ThemeColorSlot, string> {
  const opts = options === true || options == null || options === false ? {} : options
  const platformOpts = platform ? opts.platforms?.[platform] : undefined
  const names = {} as Record<ThemeColorSlot, string>
  for (const slot of THEME_COLOR_SLOTS) {
    names[slot] =
      platformOpts?.vars?.[slot] ??
      (platformOpts?.prefix !== undefined ? withPrefix(platformOpts.prefix, slot) : undefined) ??
      opts.vars?.[slot] ??
      withPrefix(opts.prefix, slot)
  }
  return names
}

function applyThemeCss(
  target: HTMLElement,
  colors: ThemeColors | undefined,
  names: Record<ThemeColorSlot, string>,
): void {
  for (const slot of THEME_COLOR_SLOTS) {
    const name = names[slot]
    const value = colors?.[slot]
    if (value !== undefined) target.style.setProperty(name, value)
    else target.style.removeProperty(name)
  }
}

function clearThemeCss(target: HTMLElement, names: Record<ThemeColorSlot, string>): void {
  for (const slot of THEME_COLOR_SLOTS) {
    target.style.removeProperty(names[slot])
  }
}

/**
 * Keeps CSS custom properties in sync with `theme.colors()`.
 * Returns an unsubscribe that clears every property this call wrote.
 */
export function syncThemeCss(
  bridge: Bridge,
  target?: HTMLElement | null,
  options?: ThemeCssOptions | boolean | null,
): Unsubscribe {
  if (options === false || options == null) return () => {}
  const el = target === undefined ? (typeof document !== 'undefined' ? document.documentElement : null) : target
  if (!el) return () => {}

  let featureOff: Unsubscribe | undefined
  let names = resolveThemeCssNames(bridge.platform, options)

  const write = () => {
    names = resolveThemeCssNames(bridge.platform, options)
    const ready = bridge.getState().status === 'ready'
    const feature = ready ? bridge.feature('theme') : undefined
    applyThemeCss(el, feature?.colors(), names)
  }

  const bind = () => {
    featureOff?.()
    featureOff = undefined
    const ready = bridge.getState().status === 'ready'
    const feature = ready ? bridge.feature('theme') : undefined
    if (feature) {
      featureOff = feature.subscribe(() => write())
    }
    write()
  }

  const offBridge = bridge.subscribe(bind)
  bind()

  return () => {
    offBridge()
    featureOff?.()
    clearThemeCss(el, names)
  }
}
