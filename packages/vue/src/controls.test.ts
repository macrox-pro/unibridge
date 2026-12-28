import { createBridge, definePlatform, isUnibridgeError } from '@unibridge/core'
import type { Bridge, ButtonDriver, ButtonState, Controls, DialogState } from '@unibridge/core'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, inject, nextTick, ref, type App, type ShallowRef } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { useBackButton, useControl, useDialog, useMainButton, useSecondaryButton } from './composables'
import { ControlSlot } from './control-slot'
import { CONTROLS_KEY } from './keys'
import { createUnibridge } from './plugin'
import { UnibridgeProvider } from './provider'

const buttonControls = [
  ['mainButton', useMainButton],
  ['secondaryButton', useSecondaryButton],
] as const

function fakeButtonDriver() {
  let handler: (() => void) | undefined
  const sync = vi.fn()
  const hide = vi.fn()
  const driver: ButtonDriver = {
    sync,
    hide,
    onClick(next) {
      handler = next
      return () => {
        if (handler === next) handler = undefined
      }
    },
  }
  return { driver, sync, hide, press: () => handler?.() }
}

function nativeButtonBridge() {
  const mainButton = fakeButtonDriver()
  const secondaryButton = fakeButtonDriver()
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const },
        features: {},
        drivers: { mainButton: mainButton.driver, secondaryButton: secondaryButton.driver },
        native: {},
      }),
    }),
  })
  return {
    bridge: createBridge({ platforms: [demo] }),
    drivers: { mainButton, secondaryButton },
  }
}

function browserBridge(): Bridge {
  return createBridge({ platforms: [], fallback: true })
}

function nativeBackBridge(): {
  bridge: Bridge
  backButton: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn>; press?: () => void }
} {
  const backButton = { show: vi.fn(), hide: vi.fn(), press: undefined as undefined | (() => void) }
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const },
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
          dialog: {
            alert: vi.fn(async () => {}),
            confirm: vi.fn(async () => true),
            show: vi.fn(async () => 'ok'),
          },
        },
        native: {},
      }),
    }),
  })
  return { bridge: createBridge({ platforms: [demo] }), backButton }
}

describe('Vue controls', () => {
  it('does not connect during SSR', () => {
    const bridge = browserBridge()
    const provide = vi.fn()
    const app = { provide, onUnmount: vi.fn() } as unknown as App
    vi.stubGlobal('window', undefined)
    try {
      createUnibridge({ bridge, autoConnect: true }).install?.(app)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(bridge.getState().status).toBe('idle')
    expect(provide).toHaveBeenCalled()
  })

  it('createUnibridge plugin provides bridge keys', async () => {
    const bridge = browserBridge()
    const Screen = defineComponent({
      setup() {
        const state = useControl('mainButton')
        return () => h('span', { 'data-testid': 'mode' }, state.value.mode)
      },
    })
    const wrapper = mount(Screen, {
      global: { plugins: [createUnibridge({ bridge })] },
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="mode"]').text()).toBe('fallback')
    wrapper.unmount()
  })

  it('provider fallbacks render only in fallback mode without an active ControlSlot', async () => {
    const bridge = browserBridge()
    const MainFallback = defineComponent({
      props: {
        text: { type: String, default: '' },
        press: { type: Function, required: true },
      },
      setup(props) {
        return () =>
          h('button', { type: 'button', 'data-testid': 'fallback-only-main', onClick: () => props.press() }, props.text)
      },
    })
    const Screen = defineComponent({
      setup() {
        useMainButton({ text: 'Save', onClick: () => {} })
        return () => null
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, fallbacks: { mainButton: MainFallback } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    await nextTick()
    expect(wrapper.get('[data-testid="fallback-only-main"]').text()).toBe('Save')
    wrapper.unmount()
  })

  it('ControlSlot suppresses the provider fallback duplicate', async () => {
    const bridge = browserBridge()
    const MainFallback = defineComponent({
      setup() {
        return () => h('button', { type: 'button', 'data-testid': 'dup-provider-main' })
      },
    })
    const Screen = defineComponent({
      setup() {
        useMainButton({ text: 'Save', onClick: () => {} })
        return () =>
          h(
            ControlSlot,
            { name: 'mainButton' },
            {
              default: (state: { text: string }) =>
                h('button', { type: 'button', 'data-testid': 'dup-slot-main' }, state.text),
            },
          )
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, fallbacks: { mainButton: MainFallback } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    await nextTick()
    expect(wrapper.find('[data-testid="dup-slot-main"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dup-provider-main"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ControlSlot returns null when inactive or not in fallback mode', async () => {
    const { bridge } = nativeBackBridge()
    const Screen = defineComponent({
      setup() {
        useBackButton(() => {})
        return () =>
          h(
            ControlSlot,
            { name: 'backButton' },
            {
              default: () => h('button', { type: 'button', 'data-testid': 'slot-back' }),
            },
          )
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
    expect(bridge.getState().status).toBe('ready')
    expect(wrapper.find('[data-testid="slot-back"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('useMainButton updates text without dropping the fallback outlet', async () => {
    const bridge = browserBridge()
    const text = ref('One')
    const Screen = defineComponent({
      setup() {
        useMainButton(() => ({ text: text.value, onClick: () => {} }))
        return () => null
      },
    })
    const MainFallback = defineComponent({
      props: { text: { type: String, default: '' } },
      setup(props) {
        return () => h('button', { type: 'button', 'data-testid': 'main-text' }, props.text)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, fallbacks: { mainButton: MainFallback } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(wrapper.get('[data-testid="main-text"]').text()).toBe('One')
    text.value = 'Two'
    await nextTick()
    await flushPromises()
    expect(wrapper.get('[data-testid="main-text"]').text()).toBe('Two')
    wrapper.unmount()
  })

  it('useSecondaryButton acquires in fallback mode', async () => {
    const bridge = browserBridge()
    const Screen = defineComponent({
      setup() {
        useSecondaryButton({ text: 'Alt', onClick: () => {} })
        return () => null
      },
    })
    const SecondaryFallback = defineComponent({
      props: { text: { type: String, default: '' } },
      setup(props) {
        return () => h('button', { type: 'button', 'data-testid': 'sec' }, props.text)
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(UnibridgeProvider, { bridge, fallbacks: { secondaryButton: SecondaryFallback } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(wrapper.get('[data-testid="sec"]').text()).toBe('Alt')
    wrapper.unmount()
  })

  for (const [name, useButton] of buttonControls) {
    it(`refreshes ${name} onClick in fallback without republishing the snapshot`, async () => {
      const bridge = browserBridge()
      const calls: string[] = []
      const text = ref('Save')
      const onClick = ref<() => void>(() => calls.push('initial'))
      const active = ref(true)
      let state: Readonly<ShallowRef<ButtonState>> | undefined
      let controls: Controls | undefined
      const Screen = defineComponent({
        setup() {
          state = useControl(name)
          controls = inject(CONTROLS_KEY, null) ?? undefined
          useButton(() => (active.value ? { text: text.value, onClick: onClick.value } : null))
          return () => null
        },
      })
      const wrapper = mount(Screen, { global: { plugins: [createUnibridge({ bridge })] } })
      await flushPromises()
      const snapshot = state!.value
      expect(snapshot.text).toBe('Save')
      snapshot.press()
      expect(calls).toEqual(['initial'])

      const emissions = vi.fn()
      const off = controls![name].subscribe(emissions)
      onClick.value = () => calls.push('replacement')
      await nextTick()
      expect(state!.value).toBe(snapshot)
      expect(emissions).not.toHaveBeenCalled()
      snapshot.press()
      expect(calls).toEqual(['initial', 'replacement'])

      text.value = 'Send'
      await nextTick()
      expect(state!.value).not.toBe(snapshot)
      expect(state!.value.text).toBe('Send')
      state!.value.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement'])

      active.value = false
      await flushPromises()
      expect(state!.value.visible).toBe(false)
      state!.value.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement'])

      active.value = true
      onClick.value = () => calls.push('reacquired')
      await flushPromises()
      expect(state!.value.visible).toBe(true)
      const reacquired = state!.value
      reacquired.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement', 'reacquired'])

      wrapper.unmount()
      reacquired.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement', 'reacquired'])
      off()
    })

    it(`refreshes ${name} onClick for native driver presses without re-syncing`, async () => {
      const { bridge, drivers } = nativeButtonBridge()
      const driver = drivers[name]
      const calls: string[] = []
      const text = ref('Save')
      const onClick = ref<() => void>(() => calls.push('initial'))
      const active = ref(true)
      const Screen = defineComponent({
        setup() {
          useButton(() => (active.value ? { text: text.value, onClick: onClick.value } : null))
          return () => null
        },
      })
      const wrapper = mount(Screen, { global: { plugins: [createUnibridge({ bridge })] } })
      await flushPromises()
      expect(bridge.getState().status).toBe('ready')
      expect(driver.sync).toHaveBeenCalled()
      driver.press()
      expect(calls).toEqual(['initial'])
      const syncsAfterMount = driver.sync.mock.calls.length

      onClick.value = () => calls.push('replacement')
      await nextTick()
      expect(driver.sync).toHaveBeenCalledTimes(syncsAfterMount)
      driver.press()
      expect(calls).toEqual(['initial', 'replacement'])

      text.value = 'Send'
      await nextTick()
      expect(driver.sync).toHaveBeenCalledTimes(syncsAfterMount + 1)
      expect(driver.sync).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'Send' }))
      driver.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement'])

      active.value = false
      await flushPromises()
      expect(driver.hide).toHaveBeenCalled()
      driver.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement'])

      active.value = true
      onClick.value = () => calls.push('reacquired')
      await flushPromises()
      driver.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement', 'reacquired'])

      driver.hide.mockClear()
      wrapper.unmount()
      expect(driver.hide).toHaveBeenCalled()
      driver.press()
      expect(calls).toEqual(['initial', 'replacement', 'replacement', 'reacquired'])
    })
  }

  it('useDialog uses native feature when available', async () => {
    const { bridge } = nativeBackBridge()
    let dialogApi: ReturnType<typeof useDialog> | undefined
    const Screen = defineComponent({
      setup() {
        dialogApi = useDialog()
        return () => null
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
    expect(bridge.getState().status).toBe('ready')
    await expect(dialogApi!.alert('hi')).resolves.toBeUndefined()
    wrapper.unmount()
  })

  it('useDialog queues FIFO in fallback when a renderer is registered', async () => {
    const bridge = browserBridge()
    const DialogFallback = defineComponent({
      props: {
        mode: { type: String, required: true },
        current: { type: Object, default: null },
      },
      setup(props) {
        return () => {
          const state = props as unknown as DialogState
          const current = state.current
          if (!current || current.kind !== 'alert') return null
          return h(
            'button',
            { type: 'button', 'data-testid': 'dlg', onClick: () => current.resolve() },
            current.message,
          )
        }
      },
    })
    const Screen = defineComponent({
      setup() {
        const dialog = useDialog()
        return () =>
          h(
            'button',
            {
              type: 'button',
              'data-testid': 'open',
              onClick: () => {
                void dialog.alert('one')
                void dialog.alert('two')
              },
            },
            'open',
          )
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge, fallbacks: { dialog: DialogFallback } }, () => h(Screen))
        },
      }),
    )
    await flushPromises()
    expect(bridge.getState().status).toBe('ready')
    await wrapper.get('[data-testid="open"]').trigger('click')
    await nextTick()
    expect(wrapper.get('[data-testid="dlg"]').text()).toBe('one')
    await wrapper.get('[data-testid="dlg"]').trigger('click')
    await nextTick()
    expect(wrapper.get('[data-testid="dlg"]').text()).toBe('two')
    // Resolve the second dialog too: the provider now disposes its controls on unmount,
    // and a dialog left pending would reject with `request_failed`.
    await wrapper.get('[data-testid="dlg"]').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-testid="dlg"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('useBackButton stacks LIFO when a later screen mounts on top', async () => {
    const { bridge, backButton } = nativeBackBridge()
    const calls: string[] = []
    const ScreenA = defineComponent({
      setup() {
        useBackButton(() => calls.push('a'))
        return () => null
      },
    })
    const ScreenB = defineComponent({
      setup() {
        useBackButton(() => calls.push('b'))
        return () => null
      },
    })
    const showB = ref(true)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h(UnibridgeProvider, { bridge }, () => [h(ScreenA), showB.value ? h(ScreenB) : null])
        },
      }),
    )
    await flushPromises()
    await vi.waitFor(() => expect(backButton.press).toBeDefined())
    backButton.press?.()
    expect(calls).toEqual(['b'])

    showB.value = false
    await flushPromises()
    backButton.press?.()
    expect(calls).toEqual(['b', 'a'])
    wrapper.unmount()
    expect(backButton.hide).toHaveBeenCalled()
  })

  it('useDialog rejects unsupported_feature without renderer', async () => {
    const bridge = browserBridge()
    let dialogApi: ReturnType<typeof useDialog> | undefined
    const Screen = defineComponent({
      setup() {
        dialogApi = useDialog()
        return () => null
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(UnibridgeProvider, { bridge, autoConnect: false, controls: { eagerFallback: false } }, () => h(Screen))
        },
      }),
    )
    await expect(dialogApi!.alert('x')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'not_connected',
    )
    await bridge.connect()
    await flushPromises()
    await expect(dialogApi!.alert('x')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'unsupported_feature',
    )
    wrapper.unmount()
  })
})
