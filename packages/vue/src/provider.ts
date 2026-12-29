import { createBridge, createControls, syncSafeAreaCss, syncThemeCss } from '@unibridge/core'
import type {
  Bridge,
  ControlName,
  Controls,
  ControlStateMap,
  ControlsOptions,
  CreateBridgeOptions,
  ViewportSnapshot,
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
  type ShallowRef,
  type VNodeChild,
} from 'vue'

import { shouldRenderFallback } from './control-slot'
import { sameControlState } from './control-snapshot'
import { BRIDGE_KEY, CONTROLS_KEY, SAFE_AREA_INSETS_KEY, VIEWPORT_OVERRIDE_KEY } from './keys'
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
  /** Per-dimension viewport overrides for `useViewport`; host and browser data fill missing axes. */
  viewport?: Partial<ViewportSnapshot>
  theme?: UnibridgeThemeOptions
  controls?: ControlsOptions
  fallbacks?: ControlFallbacks
}

interface ControlOutlet<K extends ControlName> {
  snap: ShallowRef<{ state: ControlStateMap[K]; hasSlot: boolean }>
  off: () => void
}

function useOutletState<K extends ControlName>(controls: Controls, name: K): ControlOutlet<K> {
  const snap = shallowRef({
    state: controls[name].getSnapshot() as ControlStateMap[K],
    hasSlot: controls[name].hasActiveSlot(),
  })
  function pull(): void {
    const next = controls[name].getSnapshot() as ControlStateMap[K]
    const hasSlot = controls[name].hasActiveSlot()
    const current = snap.value
    if (current.hasSlot === hasSlot && sameControlState(name, current.state, next)) return
    snap.value = { state: next, hasSlot }
  }
  const off = controls[name].subscribe(pull)
  return { snap, off }
}

/**
 * Nested / test-friendly provider. Props match `@unibridge/react` UnibridgeProvider and are
 * read once in `setup`. Unlike React, a later `bridge` identity change does not throw;
 * controls and context stay bound to the instance from setup.
 * Named scoped slots: `#backButton`, `#mainButton`, `#secondaryButton`, `#dialog`.
 */
export const UnibridgeProvider = defineComponent({
  name: 'UnibridgeProvider',
  props: {
    bridge: { type: Object as PropType<Bridge>, required: false },
    options: { type: Object as PropType<CreateBridgeOptions>, required: false },
    autoConnect: { type: Boolean, default: true },
    safeArea: { type: Object as PropType<UnibridgeSafeAreaOptions>, required: false },
    viewport: { type: Object as PropType<Partial<ViewportSnapshot>>, required: false },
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
    provide(VIEWPORT_OVERRIDE_KEY, props.viewport)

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
      // The provider owns what it created: release the stores, then the bridge.
      controlsStore.dispose()
      if (created) bridge.dispose()
    })

    function renderOutlet<K extends ControlName>(name: K, outlet: ControlOutlet<K>): VNodeChild {
      const { state, hasSlot } = outlet.snap.value
      if (!shouldRenderFallback(name, state, hasSlot)) return null

      const slot = slots[name]
      if (slot) return slot(state) ?? null

      const Fallback = props.fallbacks?.[name]
      if (!Fallback) return null
      return h(Fallback, state)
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
