import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createBridge, definePlatform } from './bridge'
import { clampVkInsets, resolveSafeArea, syncSafeAreaCss, ZERO_INSETS } from './safe-area'
import type { Insets, SafeAreaLayers } from './types'

const host: SafeAreaLayers = {
  device: { top: 44, right: 0, bottom: 34, left: 0 },
  content: { top: 48, right: 0, bottom: 0, left: 0 },
}

const css: Insets = { top: 20, right: 1, bottom: 10, left: 2 }

describe('resolveSafeArea', () => {
  it('returns none and zeros with no inputs', () => {
    expect(resolveSafeArea()).toEqual({
      source: 'none',
      device: ZERO_INSETS,
      content: ZERO_INSETS,
      total: ZERO_INSETS,
    })
  })

  it('uses CSS as device when there is no host', () => {
    expect(resolveSafeArea({ css })).toEqual({
      source: 'css-env',
      device: css,
      content: ZERO_INSETS,
      total: css,
    })
  })

  it('prefers host over CSS and sums device + content', () => {
    expect(resolveSafeArea({ host, css })).toEqual({
      source: 'host',
      device: host.device,
      content: host.content,
      total: { top: 92, right: 0, bottom: 34, left: 0 },
    })
  })

  it('lets a partial override change only that edge of total', () => {
    const area = resolveSafeArea({ host, override: { top: 12 } })
    expect(area.source).toBe('override')
    expect(area.device).toEqual(host.device)
    expect(area.content).toEqual(host.content)
    expect(area.total).toEqual({ top: 12, right: 0, bottom: 34, left: 0 })
  })

  it('keeps CSS facts under an override when there is no host', () => {
    const area = resolveSafeArea({ css, override: { bottom: 0 } })
    expect(area.source).toBe('override')
    expect(area.device).toEqual(css)
    expect(area.content).toEqual(ZERO_INSETS)
    expect(area.total).toEqual({ top: 20, right: 1, bottom: 0, left: 2 })
  })
})

describe('clampVkInsets', () => {
  it('zeros a keyboard-sized bottom and leaves normal bottoms alone', () => {
    expect(clampVkInsets({ top: 47, right: 0, bottom: 291, left: 0 }).bottom).toBe(0)
    expect(clampVkInsets({ top: 47, right: 0, bottom: 34, left: 0 }).bottom).toBe(34)
    expect(clampVkInsets({ top: 0, right: 0, bottom: 150, left: 0 }).bottom).toBe(150)
  })
})

describe('syncSafeAreaCss', () => {
  beforeEach(() => {
    for (const name of [
      '--ub-safe-top',
      '--ub-safe-right',
      '--ub-safe-bottom',
      '--ub-safe-left',
      '--ub-safe-device-top',
      '--ub-safe-device-right',
      '--ub-safe-device-bottom',
      '--ub-safe-device-left',
      '--ub-safe-content-top',
      '--ub-safe-content-right',
      '--ub-safe-content-bottom',
      '--ub-safe-content-left',
    ]) {
      document.documentElement.style.removeProperty(name)
    }
  })

  it('writes host pixels and clears them on unsubscribe', async () => {
    let current: SafeAreaLayers | undefined = host
    const handlers = new Set<(value: SafeAreaLayers | undefined) => void>()
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'ios' as const },
          features: {
            safeArea: {
              get: () => current,
              subscribe(handler) {
                handlers.add(handler)
                return () => handlers.delete(handler)
              },
            },
          },
          native: {},
        }),
      }),
    })
    const bridge = createBridge({ platforms: [demo], fallback: false })
    await bridge.connect()
    const target = document.createElement('div')
    const off = syncSafeAreaCss(bridge, target)

    expect(target.style.getPropertyValue('--ub-safe-top')).toBe('92px')
    expect(target.style.getPropertyValue('--ub-safe-device-top')).toBe('44px')
    expect(target.style.getPropertyValue('--ub-safe-content-top')).toBe('48px')

    current = {
      device: { top: 50, right: 0, bottom: 34, left: 0 },
      content: { top: 10, right: 0, bottom: 0, left: 0 },
    }
    for (const handler of handlers) handler(current)
    expect(target.style.getPropertyValue('--ub-safe-top')).toBe('60px')

    off()
    expect(target.style.getPropertyValue('--ub-safe-top')).toBe('')
  })

  it('writes env() for CSS edges and pixels for an overridden edge', async () => {
    const getComputedStyle = vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () =>
        ({
          paddingTop: '20px',
          paddingRight: '0px',
          paddingBottom: '10px',
          paddingLeft: '0px',
        }) as CSSStyleDeclaration,
    )
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'web' as const },
          features: {},
          native: {},
        }),
      }),
    })
    const bridge = createBridge({ platforms: [demo], fallback: false })
    await bridge.connect()
    const target = document.createElement('div')
    const off = syncSafeAreaCss(bridge, target, { top: 48 })

    expect(target.style.getPropertyValue('--ub-safe-top')).toBe('48px')
    expect(target.style.getPropertyValue('--ub-safe-bottom')).toBe('env(safe-area-inset-bottom, 0px)')
    expect(target.style.getPropertyValue('--ub-safe-device-bottom')).toBe('env(safe-area-inset-bottom, 0px)')
    expect(target.style.getPropertyValue('--ub-safe-content-bottom')).toBe('0px')

    off()
    getComputedStyle.mockRestore()
  })
})
