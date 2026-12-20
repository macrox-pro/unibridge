import { createBridge, definePlatform } from '@unibridge/core'
import { createMockBridge } from '@unibridge/core/mock'
import type { Bridge, ColorScheme, SafeAreaLayers, ThemeColors } from '@unibridge/core'
import { act, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { useBackButton, useBridgeState, useColorScheme, useFeature, useSafeArea, useThemeColors } from './hooks'
import { UnibridgeProvider } from './provider'

function makeBridge(options?: { withCloud?: boolean; withSafeArea?: boolean }): {
  bridge: Bridge
  backButton: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn>; press?: () => void }
  cloudStorage: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> }
  safeArea: {
    get: ReturnType<typeof vi.fn>
    publish: (value: SafeAreaLayers | undefined) => void
  }
} {
  const backButton = { show: vi.fn(), hide: vi.fn(), press: undefined as undefined | (() => void) }
  const cloudStorage = {
    limits: Object.freeze({}),
    get: vi.fn(async () => null),
    set: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  }
  let layers: SafeAreaLayers | undefined = {
    device: { top: 44, right: 0, bottom: 34, left: 0 },
    content: { top: 48, right: 0, bottom: 0, left: 0 },
  }
  const handlers = new Set<(value: SafeAreaLayers | undefined) => void>()
  const safeArea = {
    get: vi.fn(() => layers),
    publish(value: SafeAreaLayers | undefined) {
      layers = value
      for (const handler of handlers) handler(value)
    },
  }
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const, user: { id: '1', firstName: 'Zed' } },
        features: {
          backButton: {
            show: backButton.show,
            hide: backButton.hide,
            onClick(handler: () => void) {
              backButton.press = handler
              return () => {
                backButton.press = undefined
              }
            },
          },
          ...(options?.withCloud ? { cloudStorage } : {}),
          ...(options?.withSafeArea
            ? {
                safeArea: {
                  get: safeArea.get,
                  subscribe(handler: (value: SafeAreaLayers | undefined) => void) {
                    handlers.add(handler)
                    return () => handlers.delete(handler)
                  },
                },
              }
            : {}),
        },
        native: {},
      }),
    }),
  })
  return { bridge: createBridge({ platforms: [demo] }), backButton, cloudStorage, safeArea }
}

function Status() {
  const state = useBridgeState()
  const links = useFeature('links')
  const back = useFeature('backButton')
  return (
    <p>
      {state.status}:{state.launch?.user?.firstName ?? '-'}:{links ? 'links' : 'no-links'}:{back ? 'back' : 'no-back'}
    </p>
  )
}

describe('UnibridgeProvider and hooks', () => {
  it('connects on mount and re-renders with launch data and features', async () => {
    const { bridge } = makeBridge()
    render(
      <UnibridgeProvider bridge={bridge}>
        <Status />
      </UnibridgeProvider>,
    )
    expect(screen.getByText(/^idle|connecting/)).toBeTruthy()
    await waitFor(() => expect(screen.getByText('ready:Zed:no-links:back')).toBeTruthy())
  })

  it('throws a helpful error outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Status />)).toThrowError(/inside <UnibridgeProvider>/)
    spy.mockRestore()
  })

  it('manages the back button for the lifetime of the component', async () => {
    const { bridge, backButton } = makeBridge()
    const onBack = vi.fn()
    function Screen() {
      useBackButton(onBack)
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(backButton.show).toHaveBeenCalled())
    act(() => backButton.press?.())
    expect(onBack).toHaveBeenCalledTimes(1)
    view.unmount()
    expect(backButton.hide).toHaveBeenCalled()
  })

  it('keeps the back button shown when the handler changes across renders', async () => {
    const { bridge, backButton } = makeBridge()
    const calls: string[] = []
    function Screen({ tag }: { tag: string }) {
      useBackButton(() => calls.push(tag))
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Screen tag="first" />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(backButton.show).toHaveBeenCalledTimes(1))

    view.rerender(
      <UnibridgeProvider bridge={bridge}>
        <Screen tag="second" />
      </UnibridgeProvider>,
    )
    expect(backButton.show).toHaveBeenCalledTimes(1)
    expect(backButton.hide).not.toHaveBeenCalled()

    act(() => backButton.press?.())
    expect(calls).toEqual(['second'])
    view.unmount()
    expect(backButton.hide).toHaveBeenCalledTimes(1)
  })

  it('surfaces connection errors through state without throwing', async () => {
    const bridge = createBridge({ platforms: [], fallback: false })
    render(
      <UnibridgeProvider bridge={bridge}>
        <Status />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('error'))
  })

  it("useFeature('cloudStorage') is the object when ready and undefined otherwise", async () => {
    const { bridge, cloudStorage } = makeBridge({ withCloud: true })
    function Cloud() {
      const cloud = useFeature('cloudStorage')
      return <p>{cloud ? 'cloud' : 'no-cloud'}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Cloud />
      </UnibridgeProvider>,
    )
    expect(screen.getByText('no-cloud')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('cloud')).toBeTruthy())
    expect(bridge.feature('cloudStorage')).toBe(cloudStorage)

    const without = makeBridge()
    function Empty() {
      const cloud = useFeature('cloudStorage')
      return <p>{cloud ? 'cloud' : 'no-cloud'}</p>
    }
    render(
      <UnibridgeProvider bridge={without.bridge}>
        <Empty />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('no-cloud')).toBeTruthy())
  })

  it('useSafeArea follows host layers and provider insets', async () => {
    const { bridge, safeArea } = makeBridge({ withSafeArea: true })
    function View() {
      const area = useSafeArea()
      return (
        <p>
          {area.source}:{area.total.top}:{area.device.top}:{area.content.top}
        </p>
      )
    }
    render(
      <UnibridgeProvider bridge={bridge} safeArea={{ insets: { top: 12 } }}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('override:12:44:48')).toBeTruthy())

    act(() =>
      safeArea.publish({
        device: { top: 50, right: 0, bottom: 34, left: 0 },
        content: { top: 10, right: 0, bottom: 0, left: 0 },
      }),
    )
    expect(screen.getByText('override:12:50:10')).toBeTruthy()
  })

  it('useSafeArea server snapshot applies provider insets without reading window', () => {
    const { bridge } = makeBridge()
    function View() {
      const area = useSafeArea()
      return (
        <p>
          {area.source}:{area.total.top}:{area.total.bottom}
        </p>
      )
    }
    // renderToString separates adjacent text nodes with comment markers; strip them.
    const html = renderToString(
      <UnibridgeProvider bridge={bridge} autoConnect={false} safeArea={{ insets: { top: 24 } }}>
        <View />
      </UnibridgeProvider>,
    ).replaceAll('<!-- -->', '')
    expect(html).toContain('override:24:0')
  })

  it('useColorScheme re-renders when the host scheme changes', async () => {
    let scheme: ColorScheme = 'light'
    const handlers = new Set<(scheme: ColorScheme) => void>()
    const theme = {
      colorScheme: () => scheme,
      colors: () => undefined,
      subscribe(handler: (scheme: ColorScheme) => void) {
        handlers.add(handler)
        return () => handlers.delete(handler)
      },
    }
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({ launch: { platform: 'demo', os: 'web' as const }, features: { theme }, native: {} }),
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    function View() {
      const current = useColorScheme()
      return <p>{current ?? 'none'}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('light')).toBeTruthy())
    act(() => {
      scheme = 'dark'
      for (const handler of handlers) handler(scheme)
    })
    expect(screen.getByText('dark')).toBeTruthy()
  })

  it('useThemeColors keeps a stable snapshot when colors() returns an equal object', async () => {
    let palette: ThemeColors = { background: '#111111', text: '#eeeeee' }
    const handlers = new Set<(scheme: ColorScheme) => void>()
    const theme = {
      colorScheme: (): ColorScheme => 'light',
      colors: () => ({ ...palette }),
      subscribe(handler: (scheme: ColorScheme) => void) {
        handlers.add(handler)
        return () => handlers.delete(handler)
      },
    }
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({ launch: { platform: 'demo', os: 'web' as const }, features: { theme }, native: {} }),
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    const identities: Array<ThemeColors | undefined> = []
    function View() {
      const colors = useThemeColors()
      identities.push(colors)
      return <p>{colors?.background ?? 'none'}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('#111111')).toBeTruthy())
    const stable = identities.at(-1)

    // Same values, fresh identity: the cached snapshot must survive.
    palette = { background: '#111111', text: '#eeeeee' }
    act(() => {
      for (const handler of handlers) handler('light')
    })
    expect(identities.at(-1)).toBe(stable)
    expect(screen.getByText('#111111')).toBeTruthy()

    // A real palette change replaces the snapshot.
    palette = { background: '#222222', text: '#eeeeee' }
    act(() => {
      for (const handler of handlers) handler('light')
    })
    expect(screen.getByText('#222222')).toBeTruthy()
    expect(identities.at(-1)?.background).toBe('#222222')
  })

  it('disposes a bridge it created on unmount', async () => {
    const sessionDispose = vi.fn()
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'web' as const },
          features: {},
          native: {},
          dispose: sessionDispose,
        }),
      }),
    })
    const view = render(
      <UnibridgeProvider options={{ platforms: [demo] }}>
        <Status />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(view.getByText(/^ready/)).toBeTruthy())
    view.unmount()
    expect(sessionDispose).toHaveBeenCalledTimes(1)
  })

  it('leaves an app-owned bridge connected on unmount', async () => {
    const sessionDispose = vi.fn()
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'web' as const },
          features: {},
          native: {},
          dispose: sessionDispose,
        }),
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Status />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    view.unmount()
    expect(sessionDispose).not.toHaveBeenCalled()
    expect(bridge.getState().status).toBe('ready')
  })

  it('throws invalid_argument when the bridge prop changes', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const first = createBridge({ platforms: [], fallback: true })
    const second = createBridge({ platforms: [], fallback: true })
    const view = render(
      <UnibridgeProvider bridge={first}>
        <p>ok</p>
      </UnibridgeProvider>,
    )
    expect(() =>
      view.rerender(
        <UnibridgeProvider bridge={second}>
          <p>ok</p>
        </UnibridgeProvider>,
      ),
    ).toThrowError(/changed identity/)
    spy.mockRestore()
  })

  it('survives StrictMode double mount when it owns the bridge', async () => {
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({ launch: { platform: 'demo', os: 'web' as const }, features: {}, native: {} }),
      }),
    })
    render(
      <StrictMode>
        <UnibridgeProvider options={{ platforms: [demo] }}>
          <Status />
        </UnibridgeProvider>
      </StrictMode>,
    )
    await waitFor(() => expect(screen.getByText(/^ready/)).toBeTruthy())
  })

  it('provider cssVars writes and clears custom properties', async () => {
    const { bridge } = makeBridge({ withSafeArea: true })
    const view = render(
      <UnibridgeProvider bridge={bridge} safeArea={{ cssVars: true }}>
        <p>ready</p>
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(document.documentElement.style.getPropertyValue('--ub-safe-top')).toBe('92px'))
    view.unmount()
    expect(document.documentElement.style.getPropertyValue('--ub-safe-top')).toBe('')
  })

  it('useThemeColors returns a stable host palette snapshot', async () => {
    const bridge = createMockBridge({
      platform: 'telegram',
      themeColors: { background: '#111111', text: '#eeeeee' },
    })
    const seen: Array<string | undefined> = []
    function View() {
      const colors = useThemeColors()
      seen.push(colors?.background)
      return <p>{colors?.background ?? 'none'}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('#111111')).toBeTruthy())
    expect(seen.filter((value) => value === '#111111').length).toBeGreaterThan(0)
    expect(bridge.require('theme').colors()).toBe(bridge.require('theme').colors())
  })

  it('theme cssVars writes default, custom prefix, and platform override names', async () => {
    const bridge = createMockBridge({
      platform: 'telegram',
      themeColors: { background: '#111111', button: '#2481cc' },
    })
    const view = render(
      <UnibridgeProvider
        bridge={bridge}
        theme={{
          cssVars: {
            prefix: '--app-',
            platforms: {
              telegram: {
                prefix: '--tg-',
                vars: { button: '--tg-button' },
              },
            },
          },
        }}
      >
        <p>ready</p>
      </UnibridgeProvider>,
    )
    await waitFor(() => {
      expect(document.documentElement.style.getPropertyValue('--tg-background')).toBe('#111111')
      expect(document.documentElement.style.getPropertyValue('--tg-button')).toBe('#2481cc')
      expect(document.documentElement.style.getPropertyValue('--app-background')).toBe('')
    })
    view.unmount()
    expect(document.documentElement.style.getPropertyValue('--tg-background')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--tg-button')).toBe('')
  })
})
