import { createBridge, definePlatform, readBrowserViewport } from '@unibridge/core'
import { createMockBridge } from '@unibridge/core/mock'
import type { Bridge, FullscreenSnapshot, SafeAreaLayers, ViewportSnapshot } from '@unibridge/core'
import { flushPromises, mount } from '@vue/test-utils'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'

import {
  useBridge,
  useBridgeState,
  useFeature,
  useFullscreen,
  useSafeArea,
  useThemeColors,
  useViewport,
} from './composables'
import { createUnibridge } from './plugin'
import { UnibridgeProvider } from './provider'

function makeBridge(options?: { withSafeArea?: boolean; withViewport?: boolean; withFullscreen?: boolean }): {
  bridge: Bridge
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
  return { bridge: createBridge({ platforms: [demo] }), safeArea, viewport, fullscreen }
}

describe('Vue state composables', () => {
  it('useBridgeState and useFeature track readiness', async () => {
    const { bridge } = makeBridge()
    const Screen = defineComponent({
      setup() {
        const state = useBridgeState()
        const feature = useFeature('safeArea')
        return () => h('p', { 'data-testid': 'status' }, `${state.value.status}:${feature.value ? 'yes' : 'no'}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(wrapper.get('[data-testid="status"]').text()).toBe('ready:no')
    wrapper.unmount()
  })

  it('useSafeArea prefers override over host', async () => {
    const { bridge } = makeBridge({ withSafeArea: true })
    const Screen = defineComponent({
      setup() {
        const area = useSafeArea()
        return () =>
          h('p', { 'data-testid': 'safe' }, `${area.value.source}:${area.value.total.top}:${area.value.total.bottom}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, safeArea: { insets: { top: 10, bottom: 20 } } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(wrapper.get('[data-testid="safe"]').text()).toBe('override:10:20')
    wrapper.unmount()
  })

  it('useSafeArea uses host layers when no override', async () => {
    const { bridge } = makeBridge({ withSafeArea: true })
    const Screen = defineComponent({
      setup() {
        const area = useSafeArea()
        return () =>
          h('p', { 'data-testid': 'safe' }, `${area.value.source}:${area.value.total.top}:${area.value.total.bottom}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    // device 44 + content 48 = 92 top; bottom 34
    expect(wrapper.get('[data-testid="safe"]').text()).toMatch(/^host:/)
    wrapper.unmount()
  })

  it('useThemeColors tracks the host palette', async () => {
    const bridge = createMockBridge({
      platform: 'telegram',
      themeColors: { background: '#111111', text: '#eeeeee' },
    })
    const Screen = defineComponent({
      setup() {
        const colors = useThemeColors()
        return () => h('p', { 'data-testid': 'colors' }, colors.value?.background ?? 'none')
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(wrapper.get('[data-testid="colors"]').text()).toBe('#111111')
    wrapper.unmount()
  })

  it('theme cssVars writes a custom prefix', async () => {
    const bridge = createMockBridge({
      platform: 'telegram',
      themeColors: { background: '#111111' },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, theme: { cssVars: { prefix: '--x-' } } }, () => h('p', 'ready'))
        },
      }),
    )
    await flushPromises()
    expect(document.documentElement.style.getPropertyValue('--x-background')).toBe('#111111')
    wrapper.unmount()
    expect(document.documentElement.style.getPropertyValue('--x-background')).toBe('')
  })

  it('provider disposes a bridge it created on unmount', async () => {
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
    const Screen = defineComponent({
      setup() {
        const state = useBridgeState()
        return () => h('p', state.value.status)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { options: { platforms: [demo] } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('ready'))
    wrapper.unmount()
    expect(sessionDispose).toHaveBeenCalledTimes(1)
  })

  it('useSafeArea updates when the host publishes new layers', async () => {
    const { bridge, safeArea } = makeBridge({ withSafeArea: true })
    const Screen = defineComponent({
      setup() {
        const area = useSafeArea()
        return () => h('p', `host:${area.value.total.top}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    // total.top = device.top + content.top = 44 + 48.
    await vi.waitFor(() => expect(wrapper.text()).toBe('host:92'))
    safeArea.publish({
      device: { top: 50, right: 0, bottom: 34, left: 0 },
      content: { top: 10, right: 0, bottom: 0, left: 0 },
    })
    await flushPromises()
    expect(wrapper.text()).toBe('host:60')
    wrapper.unmount()
  })

  it('keeps the setup bridge when the provider bridge prop later changes identity', async () => {
    const { bridge: first } = makeBridge()
    const { bridge: second } = makeBridge()
    const current = { bridge: first }
    const Screen = defineComponent({
      setup() {
        const bridge = useBridge()
        return () => h('p', { 'data-testid': 'same' }, String(bridge === first))
      },
    })
    const Host = defineComponent({
      setup() {
        return () => h(UnibridgeProvider, { bridge: current.bridge }, () => h(Screen))
      },
    })
    const wrapper = mount(Host)
    await flushPromises()
    expect(wrapper.get('[data-testid="same"]').text()).toBe('true')
    current.bridge = second
    await wrapper.vm.$forceUpdate()
    await flushPromises()
    expect(wrapper.get('[data-testid="same"]').text()).toBe('true')
    wrapper.unmount()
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
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () => h('p', value.value ? `${value.value.width}x${value.value.height}` : 'none')
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    const fallback = readBrowserViewport(window)
    expect(fallback).toBeDefined()
    expect(wrapper.text()).toBe(`${fallback!.width}x${fallback!.height}`)

    release()
    await vi.waitFor(() => expect(wrapper.text()).toBe('390x700'))
    expect(handlers.size).toBe(1)
    snapshot = { width: 400, height: 800 }
    for (const handler of handlers) handler(snapshot)
    await nextTick()
    expect(wrapper.text()).toBe('400x800')

    wrapper.unmount()
    expect(handlers.size).toBe(0)
  })

  it('useViewport keeps a stable snapshot for equal host dimensions and updates on real changes', async () => {
    const { bridge, viewport } = makeBridge({ withViewport: true })
    const seen: Array<ViewportSnapshot | undefined> = []
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () => {
          seen.push(value.value)
          return h('p', value.value ? `${value.value.width}x${value.value.height}` : 'none')
        }
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('390x700'))
    const stable = seen.at(-1)
    const renders = seen.length
    viewport.publish({ width: 390, height: 700 })
    await nextTick()
    expect(seen.at(-1)).toBe(stable)
    expect(seen.length).toBe(renders)

    viewport.publish({ width: 400, height: 700 })
    await vi.waitFor(() => expect(wrapper.text()).toBe('400x700'))
    expect(seen.at(-1)).not.toBe(stable)
    wrapper.unmount()
    expect(viewport.handlers.size).toBe(0)
  })

  it('useViewport resolves override → host → browser per axis and ignores invalid overrides', async () => {
    const { bridge, viewport } = makeBridge({ withViewport: true })
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () => h('p', value.value ? `${value.value.width}x${value.value.height}` : 'none')
      },
    })
    const mountWithOverride = (override: Partial<ViewportSnapshot>) =>
      mount(
        defineComponent({
          setup() {
            return () => h(UnibridgeProvider, { bridge, viewport: override }, () => h(Screen))
          },
        }),
      )
    const first = mountWithOverride({ width: 320 })
    await flushPromises()
    await vi.waitFor(() => expect(first.text()).toBe('320x700'))
    expect(bridge.require('viewport').get()).toEqual({ width: 390, height: 700 })

    viewport.publish({ width: 300, height: 200 })
    await vi.waitFor(() => expect(first.text()).toBe('320x200'))
    first.unmount()

    const second = mountWithOverride({ width: 0, height: 500 })
    await flushPromises()
    await vi.waitFor(() => expect(second.text()).toBe('300x500'))
    expect(bridge.require('viewport').get()).toEqual({ width: 300, height: 200 })
    second.unmount()
  })

  it('useViewport SSR output uses plugin/provider override only and never reads window', async () => {
    const { bridge } = makeBridge({ withViewport: true })
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () => h('p', value.value ? `${value.value.width}x${value.value.height}` : 'none')
      },
    })
    const plainApp = createSSRApp(Screen)
    plainApp.use(createUnibridge({ bridge, autoConnect: false }))
    expect(await renderToString(plainApp)).toContain('none')

    const overrideApp = createSSRApp(Screen)
    overrideApp.use(createUnibridge({ bridge, autoConnect: false, viewport: { width: 320, height: 480 } }))
    expect(await renderToString(overrideApp)).toContain('320x480')

    const providerApp = createSSRApp(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, autoConnect: false, viewport: { height: 520 } }, () => h(Screen))
        },
      }),
    )
    expect(await renderToString(providerApp)).toContain('none')
  })

  it('useViewport plugin override fills only missing axes from the host', async () => {
    const { bridge } = makeBridge({ withViewport: true })
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () =>
          h('p', { 'data-testid': 'viewport' }, value.value ? `${value.value.width}x${value.value.height}` : 'none')
      },
    })
    const wrapper = mount(Screen, {
      global: { plugins: [createUnibridge({ bridge, viewport: { height: 500 } })] },
    })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.get('[data-testid="viewport"]').text()).toBe('390x500'))
    wrapper.unmount()
  })

  it('useViewport falls back to browser dimensions when the host lacks the feature and stays undefined without usable sizes', async () => {
    const { bridge } = makeBridge()
    const expected = readBrowserViewport(window)
    expect(expected).toBeDefined()
    const Screen = defineComponent({
      setup() {
        const value = useViewport()
        return () => h('p', value.value ? `${value.value.width}x${value.value.height}` : 'none')
      },
    })
    const mountScreen = () =>
      mount(
        defineComponent({
          setup() {
            return () => h(UnibridgeProvider, { bridge }, () => h(Screen))
          },
        }),
      )
    const first = mountScreen()
    await flushPromises()
    await vi.waitFor(() => expect(first.text()).toBe(`${expected!.width}x${expected!.height}`))
    first.unmount()

    const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    const heightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight')
    const visualDescriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 0 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 0 })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined })
    try {
      const blocked = mountScreen()
      await flushPromises()
      await vi.waitFor(() => expect(blocked.text()).toBe('none'))
      blocked.unmount()
    } finally {
      if (widthDescriptor) Object.defineProperty(window, 'innerWidth', widthDescriptor)
      if (heightDescriptor) Object.defineProperty(window, 'innerHeight', heightDescriptor)
      if (visualDescriptor) Object.defineProperty(window, 'visualViewport', visualDescriptor)
    }
  })
})

describe('useFullscreen', () => {
  it('subscribes on mount, stays stable for equal snapshots, updates on scope changes and cleans up', async () => {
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
    const Screen = defineComponent({
      setup() {
        const value = useFullscreen()
        return () => {
          seen.push(value.value)
          return h('p', value.value ? `${value.value.fullscreen}:${value.value.scope}` : 'none')
        }
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, autoConnect: false }, () => h(Screen))
        },
      }),
    )
    expect(seen[0]).toBeUndefined()
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('false:host-shell'))
    expect(fullscreen.handlers.size).toBe(1)
    const first = seen.at(-1)
    const renders = seen.length

    fullscreen.publish({ fullscreen: false, scope: 'host-shell' })
    await nextTick()
    expect(seen.at(-1)).toBe(first)
    expect(seen.length).toBe(renders)

    fullscreen.publish({ fullscreen: false, scope: 'host-placement' })
    await nextTick()
    expect(wrapper.text()).toBe('false:host-placement')
    expect(seen.at(-1)).not.toBe(first)
    const second = seen.at(-1)

    fullscreen.publish({ fullscreen: true, scope: 'host-placement' })
    await nextTick()
    expect(wrapper.text()).toBe('true:host-placement')
    expect(seen.at(-1)).not.toBe(second)

    wrapper.unmount()
    expect(unsubscribed).toHaveBeenCalledTimes(1)
    bridge.dispose()
    expect(fullscreen.handlers.size).toBe(0)
  })

  it('keeps the state composable live when feature commands enter and exit fullscreen', async () => {
    const { bridge } = makeBridge({ withFullscreen: true })
    await bridge.connect()
    const Screen = defineComponent({
      setup() {
        const value = useFullscreen()
        return () => h('p', value.value ? `${value.value.fullscreen}:${value.value.scope}` : 'none')
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, autoConnect: false }, () => h(Screen))
        },
      }),
    )
    await vi.waitFor(() => expect(wrapper.text()).toBe('false:host-shell'))
    const feature = bridge.require('fullscreen')
    await feature.request?.()
    await nextTick()
    expect(wrapper.text()).toBe('true:host-shell')
    await feature.exit?.()
    await nextTick()
    expect(wrapper.text()).toBe('false:host-shell')
    wrapper.unmount()
    bridge.dispose()
  })

  it('renders undefined during SSR and initial hydration even when the supplied bridge is ready', async () => {
    const { bridge, fullscreen } = makeBridge({ withFullscreen: true })
    await bridge.connect()
    const seen: Array<FullscreenSnapshot | undefined> = []
    const Screen = defineComponent({
      setup() {
        const value = useFullscreen()
        return () => {
          seen.push(value.value)
          return h('p', value.value ? `${value.value.fullscreen}:${value.value.scope}` : 'none')
        }
      },
    })
    const serverApp = createSSRApp(Screen)
    serverApp.use(createUnibridge({ bridge, autoConnect: false }))
    const html = await renderToString(serverApp)
    expect(html).toContain('none')
    expect(seen).toEqual([undefined])

    seen.length = 0
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const clientApp = createSSRApp(Screen)
    clientApp.use(createUnibridge({ bridge, autoConnect: false }))
    clientApp.mount(container)
    expect(seen[0]).toBeUndefined()
    expect(container.textContent).toContain('none')
    await flushPromises()
    await vi.waitFor(() => expect(container.textContent).toContain('false:host-shell'))
    expect(seen.at(-1)).toEqual({ fullscreen: false, scope: 'host-shell' })
    clientApp.unmount()
    container.remove()
    bridge.dispose()
    expect(fullscreen.handlers.size).toBe(0)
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
    await bridge.connect()
    const firstFeature = bridge.require('fullscreen')
    const originalSubscribe = firstFeature.subscribe
    const firstUnsubscribed = vi.fn()
    vi.spyOn(firstFeature, 'subscribe').mockImplementation((handler) => {
      const off = originalSubscribe(handler)
      return () => {
        firstUnsubscribed()
        off()
      }
    })
    const Screen = defineComponent({
      setup() {
        const value = useFullscreen()
        return () => h('p', value.value ? `${value.value.fullscreen}:${value.value.scope}` : 'none')
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, autoConnect: false }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('false:host-shell'))
    expect(handlersSets[0]!.size).toBe(1)

    bridge.dispose()
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('none'))
    expect(firstUnsubscribed).toHaveBeenCalledTimes(1)
    expect(handlersSets[0]!.size).toBe(0)

    await bridge.connect()
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('false:host-shell'))
    expect(handlersSets[1]!.size).toBe(1)
    snapshots[1] = { fullscreen: true, scope: 'host-placement' }
    for (const handler of handlersSets[1]!) handler(snapshots[1])
    await nextTick()
    expect(wrapper.text()).toBe('true:host-placement')

    wrapper.unmount()
    bridge.dispose()
    expect(handlersSets[1]!.size).toBe(0)
  })

  it('forwards plugin and provider options.fullscreen to internally created bridges', async () => {
    let connections = 0
    const hostSnapshot: FullscreenSnapshot = { fullscreen: false, scope: 'host-shell' }
    const platform = definePlatform({
      id: 'options-fullscreen',
      detect: () => true,
      load: async () => ({
        id: 'options-fullscreen',
        connect: async () => {
          connections += 1
          return {
            launch: { platform: 'options-fullscreen', os: 'web' as const },
            features: {
              fullscreen: {
                get: () => hostSnapshot,
                subscribe: () => () => {},
              },
            },
            native: {},
          }
        },
      }),
    })
    const Screen = defineComponent({
      setup() {
        const value = useFullscreen()
        return () => h('p', value.value ? `${value.value.fullscreen}:${value.value.scope}` : 'none')
      },
    })
    const positive = mount(Screen, {
      global: { plugins: [createUnibridge({ options: { platforms: [platform] } })] },
    })
    await vi.waitFor(() => expect(positive.text()).toBe('false:host-shell'))
    expect(connections).toBe(1)
    positive.unmount()

    const disabled = mount(Screen, {
      global: {
        plugins: [createUnibridge({ options: { platforms: [platform], fullscreen: false } })],
      },
    })
    await vi.waitFor(() => expect(connections).toBe(2))
    await flushPromises()
    expect(disabled.text()).toBe('none')
    disabled.unmount()

    const provider = mount(
      defineComponent({
        setup() {
          return () =>
            h(UnibridgeProvider, { options: { platforms: [platform], fullscreen: { policy: 'browser-only' } } }, () =>
              h(Screen),
            )
        },
      }),
    )
    await vi.waitFor(() => expect(connections).toBe(3))
    await flushPromises()
    expect(provider.text()).toBe('none')
    provider.unmount()
  })
})
