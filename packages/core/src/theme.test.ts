import { describe, expect, it } from 'vitest'

import { createBridge, definePlatform } from './bridge'
import { createMockBridge } from './mock'
import {
  mapTelegramThemeParams,
  resolveThemeCssNames,
  syncThemeCss,
  TELEGRAM_THEME_PARAM_SLOTS,
  THEME_COLOR_SLOTS,
} from './theme'

describe('mapTelegramThemeParams', () => {
  it('maps known keys and omits empty values', () => {
    const colors = mapTelegramThemeParams({
      bg_color: '#111111',
      text_color: '#eeeeee',
      hint_color: '',
      button_color: '#2481cc',
    })
    expect(colors).toEqual({
      background: '#111111',
      text: '#eeeeee',
      button: '#2481cc',
    })
    expect(Object.isFrozen(colors)).toBe(true)
  })

  it('returns undefined when nothing is present', () => {
    expect(mapTelegramThemeParams({})).toBeUndefined()
    expect(mapTelegramThemeParams(undefined)).toBeUndefined()
  })

  it('covers every documented Telegram themeParams key', () => {
    expect(Object.keys(TELEGRAM_THEME_PARAM_SLOTS).toSorted()).toEqual(
      [
        'accent_text_color',
        'bg_color',
        'bottom_bar_bg_color',
        'button_color',
        'button_text_color',
        'destructive_text_color',
        'header_bg_color',
        'hint_color',
        'link_color',
        'secondary_bg_color',
        'section_bg_color',
        'section_header_text_color',
        'section_separator_color',
        'subtitle_text_color',
        'text_color',
      ].toSorted(),
    )
  })
})

describe('resolveThemeCssNames', () => {
  it('uses the default prefix', () => {
    const names = resolveThemeCssNames('telegram', true)
    expect(names.background).toBe('--ub-theme-background')
    expect(names.secondaryBackground).toBe('--ub-theme-secondary-background')
    expect(names.buttonText).toBe('--ub-theme-button-text')
    expect(THEME_COLOR_SLOTS.every((slot) => typeof names[slot] === 'string')).toBe(true)
  })

  it('applies top-level prefix and vars', () => {
    const names = resolveThemeCssNames('telegram', {
      prefix: '--app-',
      vars: { background: '--surface' },
    })
    expect(names.background).toBe('--surface')
    expect(names.text).toBe('--app-text')
  })

  it('prefers platform overrides over top-level options', () => {
    const names = resolveThemeCssNames('telegram', {
      prefix: '--app-',
      vars: { background: '--surface' },
      platforms: {
        telegram: {
          prefix: '--tg-',
          vars: { button: '--tg-button' },
        },
      },
    })
    expect(names.background).toBe('--tg-background')
    expect(names.button).toBe('--tg-button')
    expect(names.text).toBe('--tg-text')
  })
})

describe('syncThemeCss', () => {
  it('writes host colors and clears them on unsubscribe', async () => {
    const bridge = createMockBridge({
      platform: 'telegram',
      colorScheme: 'dark',
      themeColors: {
        background: '#111111',
        text: '#ffffff',
      },
    })
    await bridge.connect()
    const off = syncThemeCss(bridge, document.documentElement, true)
    expect(document.documentElement.style.getPropertyValue('--ub-theme-background')).toBe('#111111')
    expect(document.documentElement.style.getPropertyValue('--ub-theme-text')).toBe('#ffffff')
    expect(document.documentElement.style.getPropertyValue('--ub-theme-button')).toBe('')
    off()
    expect(document.documentElement.style.getPropertyValue('--ub-theme-background')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--ub-theme-text')).toBe('')
  })

  it('is a no-op when cssVars is false', async () => {
    const bridge = createMockBridge({ platform: 'telegram', themeColors: { background: '#000' } })
    await bridge.connect()
    const off = syncThemeCss(bridge, document.documentElement, false)
    expect(document.documentElement.style.getPropertyValue('--ub-theme-background')).toBe('')
    off()
  })

  it('rewrites when the theme feature notifies', async () => {
    const listeners = new Set<(scheme: 'light' | 'dark') => void>()
    let colors: { background?: string } | undefined = { background: '#111111' }
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'web' as const },
          features: {
            theme: {
              colorScheme: () => 'dark' as const,
              colors: () => colors,
              subscribe(handler) {
                listeners.add(handler)
                return () => listeners.delete(handler)
              },
            },
          },
          native: {},
        }),
      }),
    })
    const bridge = createBridge({ platforms: [demo], fallback: false })
    await bridge.connect()
    const off = syncThemeCss(bridge, document.documentElement, { prefix: '--x-' })
    expect(document.documentElement.style.getPropertyValue('--x-background')).toBe('#111111')
    colors = undefined
    for (const handler of listeners) handler('dark')
    expect(document.documentElement.style.getPropertyValue('--x-background')).toBe('')
    off()
  })
})
