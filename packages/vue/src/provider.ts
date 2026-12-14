import { createBridge, createControls, syncSafeAreaCss, syncThemeCss } from '@unibridge/core'
import type {
  BackState,
  Bridge,
  ButtonState,
  Controls,
  ControlsOptions,
  CreateBridgeOptions,
  DialogState,
} from '@unibridge/core'
import {
  defineComponent,
  Fragment,
  h,
  onMounted,
  onUnmounted,
  provide,
  shallowRef,
  type Component,
  type PropType,
  type VNodeChild,
} from 'vue'

import { shouldRenderFallback } from './control-slot'
import { BRIDGE_KEY, CONTROLS_KEY, SAFE_AREA_INSETS_KEY } from './keys'
import type { UnibridgeSafeAreaOptions, UnibridgeThemeOptions } from './plugin'

export interface ControlFallbacks {
  backButton?: Component
  mainButton?: Component
  secondaryButton?: Component
  dialog?: Component
}

export type { UnibridgeSafeAreaOptions, UnibridgeThemeOptions }

export interface UnibridgeProviderProps {
  bridge?: Bridge
  options?: CreateBridgeOptions
  autoConnect?: boolean
  safeArea?: UnibridgeSafeAreaOptions
  theme?: UnibridgeThemeOptions
  controls?: ControlsOptions
  fallbacks?: ControlFallbacks
}

function useOutletState(controls: Controls, name: 'backButton' | 'mainButton' | 'secondaryButton' | 'dialog') {
  const snap = shallowRef({
    state: controls[name].getSnapshot(),
    hasSlot: controls[name].hasActiveSlot(),
  })
  function pull(): void {
    snap.value = {
      state: controls[name].getSnapshot(),
      hasSlot: controls[name].hasActiveSlot(),
    }
  }
  const off = controls[name].subscribe(pull)
  return { snap, off }
}

/**
 * Nested / test-friendly provider. Props match `@unibridge/react` UnibridgeProvider.
 * Named scoped slots: `#backButton`, `#mainButton`, `#secondaryButton`, `#dialog`.
 */
export const UnibridgeProvider = defineComponent({
  name: 'UnibridgeProvider',
  props: {
    bridge: { type: Object as PropType<Bridge>, required: false },
    options: { type: Object as PropType<CreateBridgeOptions>, required: false },
    autoConnect: { type: Boolean, default: true },
    safeArea: { type: Object as PropType<UnibridgeSafeAreaOptions>, required: false },
    theme: { type: Object as PropType<UnibridgeThemeOptions>, required: false },
    controls: { type: Object as PropType<ControlsOptions>, required: false },
    fallbacks: { type: Object as PropType<ControlFallbacks>, required: false },
  },
  setup(props, { slots }) {
    // `options` / owned bridge are read once on setup (same as React mount).
    const created = props.bridge ? undefined : createBridge(props.options)
    const bridge = props.bridge ?? created
    if (!bridge) throw new Error('UnibridgeProvider needs a `bridge` prop from the first render onward')
    const controlsStore = createControls(bridge, props.controls)

    provide(BRIDGE_KEY, bridge)
    provide(CONTROLS_KEY, controlsStore)
    provide(SAFE_AREA_INSETS_KEY, props.safeArea?.insets)

    const back = useOutletState(controlsStore, 'backButton')
    const main = useOutletState(controlsStore, 'mainButton')
    const secondary = useOutletState(controlsStore, 'secondaryButton')
    const dialog = useOutletState(controlsStore, 'dialog')

    let offCss: (() => void) | undefined
    let offThemeCss: (() => void) | undefined
    let offRenderer: (() => void) | undefined

    onMounted(() => {
      if (props.autoConnect) {
        bridge.connect().catch(() => {
          // Failure is exposed through useBridgeState().error.
        })
      }
      // StrictMode-safe: detach only unsubscribes the bridge; stacks survive remount.
      controlsStore.attach()
      if (props.safeArea?.cssVars && typeof document !== 'undefined') {
        offCss = syncSafeAreaCss(bridge, document.documentElement, props.safeArea.insets)
      }
      if (props.theme?.cssVars && typeof document !== 'undefined') {
        offThemeCss = syncThemeCss(bridge, document.documentElement, props.theme.cssVars)
      }
      const hasDialogUi = Boolean(slots.dialog || props.fallbacks?.dialog)
      if (hasDialogUi) offRenderer = controlsStore.dialog.registerRenderer()
    })

    onUnmounted(() => {
      offCss?.()
      offThemeCss?.()
      offRenderer?.()
      back.off()
      main.off()
      secondary.off()
      dialog.off()
      controlsStore.detach()
    })

    function renderOutlet(
      name: 'backButton' | 'mainButton' | 'secondaryButton' | 'dialog',
      outlet: { snap: { value: { state: BackState | ButtonState | DialogState; hasSlot: boolean } } },
    ): VNodeChild {
      const { state, hasSlot } = outlet.snap.value
      if (!shouldRenderFallback(name, state as never, hasSlot)) return null

      const slot = slots[name]
      if (slot) return slot(state) ?? null

      const Fallback = props.fallbacks?.[name]
      if (!Fallback) return null
      return h(Fallback, state as never)
    }

    return (): VNodeChild =>
      h(Fragment, null, [
        slots.default?.() ?? null,
        renderOutlet('backButton', back),
        renderOutlet('mainButton', main),
        renderOutlet('secondaryButton', secondary),
        renderOutlet('dialog', dialog),
      ])
  },
})
