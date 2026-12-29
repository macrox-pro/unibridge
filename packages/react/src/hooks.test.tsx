import { createBridge, definePlatform, readBrowserViewport } from '@unibridge/core'
import { createMockBridge } from '@unibridge/core/mock'
import type {
  Bridge,
  ColorScheme,
  FullscreenSnapshot,
  SafeAreaLayers,
  ThemeColors,
  ViewportSnapshot,
} from '@unibridge/core'
import { act, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import {
  useBackButton,
  useBridgeState,
  useColorScheme,
  useFeature,
  useFullscreen,
  useSafeArea,
  useThemeColors,
  useViewport,
} from './hooks'
import { UnibridgeProvider } from './provider'

function makeBridge(options?: {
  withCloud?: boolean
  withSafeArea?: boolean
  withViewport?: boolean
  withFullscreen?: boolean
}): {
  bridge: Bridge
  backButton: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn>; press?: () => void }
  cloudStorage: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> }
  safeArea: {
    get: ReturnType<typeof vi.fn>
    publish: (value: SafeAreaLayers | undefined) => void
  }
  viewport: {
    get: ReturnType<typeof vi.fn>
    subscribe: ReturnType<typeof vi.fn>
    publish: (value: ViewportSnapshot | undefined) => void
    handlers: Set<(value: ViewportSnapshot | undefined) => void>
  }
  fullscreen: {
    get: ReturnType<typeof vi.fn>
    subscribe: ReturnType<typeof vi.fn>
    request: ReturnType<typeof vi.fn>
    exit: ReturnType<typeof vi.fn>
    publish: (value: FullscreenSnapshot | undefined) => void
    handlers: Set<(value: FullscreenSnapshot | undefined) => void>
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
  let snapshot: ViewportSnapshot | undefined = { width: 390, height: 700 }
  const viewportHandlers = new Set<(value: ViewportSnapshot | undefined) => void>()
  const viewport = {
    get: vi.fn(() => snapshot),
    subscribe: vi.fn((handler: (value: ViewportSnapshot | undefined) => void) => {
      viewportHandlers.add(handler)
      return () => {
        viewportHandlers.delete(handler)
      }
    }),
    publish(value: ViewportSnapshot | undefined) {
      snapshot = value
      for (const handler of viewportHandlers) handler(value)
    },
    handlers: viewportHandlers,
  }
  let fullscreenSnapshot: FullscreenSnapshot | undefined = { fullscreen: false, scope: 'host-shell' }
  const fullscreenHandlers = new Set<(value: FullscreenSnapshot | undefined) => void>()
  const fullscreen = {
    get: vi.fn(() => fullscreenSnapshot),
    subscribe: vi.fn((handler: (value: FullscreenSnapshot | undefined) => void) => {
      fullscreenHandlers.add(handler)
      return () => {
        fullscreenHandlers.delete(handler)
      }
    }),
    publish(value: FullscreenSnapshot | undefined) {
      fullscreenSnapshot = value
      for (const handler of fullscreenHandlers) handler(value)
    },
    request: vi.fn(async () => {
      fullscreenSnapshot = { fullscreen: true, scope: 'host-shell' }
      for (const handler of fullscreenHandlers) handler(fullscreenSnapshot)
    }),
    exit: vi.fn(async () => {
      fullscreenSnapshot = { fullscreen: false, scope: 'host-shell' }
      for (const handler of fullscreenHandlers) handler(fullscreenSnapshot)
    }),
    handlers: fullscreenHandlers,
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
          ...(options?.withViewport
            ? {
                viewport: {
                  get: viewport.get,
                  subscribe: viewport.subscribe,
                },
              }
            : {}),
          ...(options?.withFullscreen
            ? {
                fullscreen: {
                  get: fullscreen.get,
                  subscribe: fullscreen.subscribe,
                  request: fullscreen.request,
                  exit: fullscreen.exit,
                },
              }
            : {}),
        },
        native: {},
      }),
    }),
  })
  return {
    bridge: createBridge({ platforms: [demo] }),
    backButton,
    cloudStorage,
    safeArea,
    viewport,
    fullscreen,
  }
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

  it('useViewport uses browser fallback before ready, host snapshots after ready and cleans up on unmount', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const handlers = new Set<(value: ViewportSnapshot | undefined) => void>()
    let snapshot: ViewportSnapshot | undefined = { width: 390, height: 700 }
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => {
          await gate
          return {
            launch: { platform: 'demo', os: 'web' as const },
            features: {
              viewport: {
                get: () => snapshot,
                subscribe(handler: (value: ViewportSnapshot | undefined) => void) {
                  handlers.add(handler)
                  return () => handlers.delete(handler)
                },
              },
            },
            native: {},
          }
        },
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    function View() {
      const value = useViewport()
      return <p>{value ? `${value.width}x${value.height}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    const fallback = readBrowserViewport(window)
    expect(fallback).toBeDefined()
    expect(screen.getByText(`${fallback!.width}x${fallback!.height}`)).toBeTruthy()

    act(() => release())
    await waitFor(() => expect(screen.getByText('390x700')).toBeTruthy())
    expect(handlers.size).toBe(1)
    act(() => {
      snapshot = { width: 400, height: 800 }
      for (const handler of handlers) handler(snapshot)
    })
    expect(screen.getByText('400x800')).toBeTruthy()

    view.unmount()
    expect(handlers.size).toBe(0)
  })

  it('useViewport keeps a stable snapshot for equal host dimensions and updates on real changes', async () => {
    const { bridge, viewport } = makeBridge({ withViewport: true })
    const seen: Array<ViewportSnapshot | undefined> = []
    function View() {
      const value = useViewport()
      seen.push(value)
      return <p>{value ? `${value.width}x${value.height}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('390x700')).toBeTruthy())
    const stable = seen.at(-1)
    const renders = seen.length
    act(() => viewport.publish({ width: 390, height: 700 }))
    expect(seen.at(-1)).toBe(stable)
    expect(seen.length).toBe(renders)

    act(() => viewport.publish({ width: 400, height: 700 }))
    expect(seen.at(-1)).not.toBe(stable)
    expect(screen.getByText('400x700')).toBeTruthy()
    view.unmount()
    expect(viewport.handlers.size).toBe(0)
  })

  it('useViewport resolves override → host → browser per axis and ignores invalid overrides', async () => {
    const { bridge, viewport } = makeBridge({ withViewport: true })
    function View() {
      const value = useViewport()
      return <p>{value ? `${value.width}x${value.height}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge} viewport={{ width: 320 }}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('320x700')).toBeTruthy())
    expect(bridge.require('viewport').get()).toEqual({ width: 390, height: 700 })

    act(() => viewport.publish({ width: 300, height: 200 }))
    expect(screen.getByText('320x200')).toBeTruthy()

    view.rerender(
      <UnibridgeProvider bridge={bridge} viewport={{ width: 0, height: 500 }}>
        <View />
      </UnibridgeProvider>,
    )
    expect(screen.getByText('300x500')).toBeTruthy()
    view.unmount()
  })

  it('useViewport server snapshot uses provider override only and never reads window', () => {
    const { bridge } = makeBridge({ withViewport: true })
    function View() {
      const value = useViewport()
      return <p>{value ? `${value.width}x${value.height}` : 'none'}</p>
    }
    const plain = renderToString(
      <UnibridgeProvider bridge={bridge} autoConnect={false}>
        <View />
      </UnibridgeProvider>,
    ).replaceAll('<!-- -->', '')
    expect(plain).toContain('none')

    const withOverride = renderToString(
      <UnibridgeProvider bridge={bridge} autoConnect={false} viewport={{ width: 320, height: 480 }}>
        <View />
      </UnibridgeProvider>,
    ).replaceAll('<!-- -->', '')
    expect(withOverride).toContain('320x480')
  })

  it('useViewport falls back to browser dimensions when the host lacks the feature and stays undefined without usable sizes', async () => {
    const { bridge } = makeBridge()
    const expected = readBrowserViewport(window)
    expect(expected).toBeDefined()
    function View() {
      const value = useViewport()
      return <p>{value ? `${value.width}x${value.height}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText(`${expected!.width}x${expected!.height}`)).toBeTruthy())
    view.unmount()

    const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    const heightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight')
    const visualDescriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 0 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 0 })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined })
    try {
      const blocked = render(
        <UnibridgeProvider bridge={bridge}>
          <View />
        </UnibridgeProvider>,
      )
      await waitFor(() => expect(screen.getByText('none')).toBeTruthy())
      blocked.unmount()
    } finally {
      if (widthDescriptor) Object.defineProperty(window, 'innerWidth', widthDescriptor)
      if (heightDescriptor) Object.defineProperty(window, 'innerHeight', heightDescriptor)
      if (visualDescriptor) Object.defineProperty(window, 'visualViewport', visualDescriptor)
    }
  })
})

describe('useFullscreen', () => {
  it('exposes stable snapshots, notifies on scope and boolean changes and cleans up on unmount', async () => {
    const { bridge, fullscreen } = makeBridge({ withFullscreen: true })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const originalSubscribe = feature.subscribe
    const unsubscribed = vi.fn()
    vi.spyOn(feature, 'subscribe').mockImplementation((handler) => {
      const off = originalSubscribe(handler)
      return () => {
        unsubscribed()
        off()
      }
    })
    const seen: Array<FullscreenSnapshot | undefined> = []
    function View() {
      const value = useFullscreen()
      seen.push(value)
      return <p>{value ? `${value.fullscreen}:${value.scope}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge} autoConnect={false}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('false:host-shell')).toBeTruthy())
    const first = seen.at(-1)
    const renders = seen.length
    expect(fullscreen.handlers.size).toBe(1)

    act(() => fullscreen.publish({ fullscreen: false, scope: 'host-shell' }))
    expect(seen.at(-1)).toBe(first)
    expect(seen.length).toBe(renders)

    act(() => fullscreen.publish({ fullscreen: false, scope: 'host-placement' }))
    expect(screen.getByText('false:host-placement')).toBeTruthy()
    expect(seen.at(-1)).not.toBe(first)
    const second = seen.at(-1)

    act(() => fullscreen.publish({ fullscreen: true, scope: 'host-placement' }))
    expect(screen.getByText('true:host-placement')).toBeTruthy()
    expect(seen.at(-1)).not.toBe(second)

    view.unmount()
    expect(unsubscribed).toHaveBeenCalledTimes(1)
    bridge.dispose()
    expect(fullscreen.handlers.size).toBe(0)
  })

  it('keeps the state hook live when feature commands enter and exit fullscreen', async () => {
    const { bridge } = makeBridge({ withFullscreen: true })
    await bridge.connect()
    function View() {
      const value = useFullscreen()
      return <p>{value ? `${value.fullscreen}:${value.scope}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge} autoConnect={false}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('false:host-shell')).toBeTruthy())
    const feature = bridge.require('fullscreen')
    await act(async () => {
      await feature.request?.()
    })
    expect(screen.getByText('true:host-shell')).toBeTruthy()
    await act(async () => {
      await feature.exit?.()
    })
    expect(screen.getByText('false:host-shell')).toBeTruthy()
    view.unmount()
    bridge.dispose()
  })

  it('returns undefined during SSR and initial hydration even with a ready bridge', async () => {
    const { bridge } = makeBridge({ withFullscreen: true })
    await bridge.connect()
    const seen: Array<FullscreenSnapshot | undefined> = []
    function View() {
      const value = useFullscreen()
      seen.push(value)
      return <p>{value ? `${value.fullscreen}:${value.scope}` : 'none'}</p>
    }
    const element = (
      <UnibridgeProvider bridge={bridge} autoConnect={false}>
        <View />
      </UnibridgeProvider>
    )
    const html = renderToString(element)
    expect(html.replaceAll('<!-- -->', '')).toContain('none')
    expect(seen).toEqual([undefined])

    seen.length = 0
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    try {
      await act(async () => {
        root = hydrateRoot(container, element)
      })
      expect(seen[0]).toBeUndefined()
      await waitFor(() => expect(screen.getByText('false:host-shell')).toBeTruthy())
      expect(seen.at(-1)).toEqual({ fullscreen: false, scope: 'host-shell' })
    } finally {
      await act(async () => {
        root?.unmount()
      })
      container.remove()
    }
  })

  it('resubscribes on reconnect and releases the previous feature subscription', async () => {
    const handlersSets: Array<Set<(value: FullscreenSnapshot | undefined) => void>> = []
    const snapshots: Array<FullscreenSnapshot | undefined> = []
    let connections = 0
    const demo = definePlatform({
      id: 'fullscreen-demo',
      detect: () => true,
      load: async () => ({
        id: 'fullscreen-demo',
        connect: async () => {
          const index = connections
          connections += 1
          snapshots[index] = { fullscreen: false, scope: 'host-shell' }
          const handlers = new Set<(value: FullscreenSnapshot | undefined) => void>()
          handlersSets[index] = handlers
          return {
            launch: { platform: 'fullscreen-demo', os: 'web' as const },
            features: {
              fullscreen: {
                get: () => snapshots[index],
                subscribe(handler: (value: FullscreenSnapshot | undefined) => void) {
                  handlers.add(handler)
                  return () => {
                    handlers.delete(handler)
                  }
                },
              },
            },
            native: {},
          }
        },
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    function View() {
      const value = useFullscreen()
      return <p>{value ? `${value.fullscreen}:${value.scope}` : 'none'}</p>
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('false:host-shell')).toBeTruthy())
    expect(handlersSets[0]!.size).toBe(1)

    act(() => bridge.dispose())
    await waitFor(() => expect(screen.getByText('none')).toBeTruthy())
    expect(handlersSets[0]!.size).toBe(0)

    await act(async () => {
      await bridge.connect()
    })
    await waitFor(() => expect(screen.getByText('false:host-shell')).toBeTruthy())
    expect(handlersSets[1]!.size).toBe(1)
    snapshots[1] = { fullscreen: true, scope: 'host-placement' }
    act(() => {
      for (const handler of handlersSets[1]!) handler(snapshots[1])
    })
    expect(screen.getByText('true:host-placement')).toBeTruthy()

    view.unmount()
    bridge.dispose()
    expect(handlersSets[1]!.size).toBe(0)
  })

  it('forwards provider options.fullscreen to an internally created bridge', async () => {
    const hostSnapshot: FullscreenSnapshot = { fullscreen: false, scope: 'host-shell' }
    const host = {
      get: () => hostSnapshot,
      subscribe: () => () => {},
    }
    const platform = definePlatform({
      id: 'provider-fullscreen',
      detect: () => true,
      load: async () => ({
        id: 'provider-fullscreen',
        connect: async () => ({
          launch: { platform: 'provider-fullscreen', os: 'web' as const },
          features: { fullscreen: host },
          native: {},
        }),
      }),
    })
    function View() {
      const value = useFullscreen()
      return <p>{value ? `${value.fullscreen}:${value.scope}` : 'none'}</p>
    }
    const disabled = render(
      <UnibridgeProvider options={{ platforms: [platform], fullscreen: false }}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('none')).toBeTruthy())
    disabled.unmount()

    const browserOnly = render(
      <UnibridgeProvider options={{ platforms: [platform], fullscreen: { policy: 'browser-only' } }}>
        <View />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('none')).toBeTruthy())
    browserOnly.unmount()
  })
})
