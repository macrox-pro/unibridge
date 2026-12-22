import { createBridge, definePlatform } from '@unibridge/core'
import { createMockBridge } from '@unibridge/core/mock'
import type { Bridge, SafeAreaLayers } from '@unibridge/core'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { useBridge, useBridgeState, useFeature, useSafeArea, useThemeColors } from './composables'
import { UnibridgeProvider } from './provider'

function makeBridge(options?: { withSafeArea?: boolean }): {
  bridge: Bridge
  safeArea: {
    get: ReturnType<typeof vi.fn>
    publish: (value: SafeAreaLayers | undefined) => void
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
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const, user: { id: '1', firstName: 'Zed' } },
        features: options?.withSafeArea
          ? {
              safeArea: {
                get: safeArea.get,
                subscribe(handler: (value: SafeAreaLayers | undefined) => void) {
                  handlers.add(handler)
                  return () => handlers.delete(handler)
                },
              },
            }
          : {},
        native: {},
      }),
    }),
  })
  return { bridge: createBridge({ platforms: [demo] }), safeArea }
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
})
