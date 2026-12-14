import {
  readCssSafeArea,
  resolveSafeArea,
  type Bridge,
  type BridgeState,
  type ButtonConfig,
  type ColorScheme,
  type ControlName,
  type ControlStateMap,
  type DialogFeature,
  type FeatureMap,
  type FeatureName,
  type LaunchInfo,
  type SafeArea,
  type ThemeColors,
} from '@unibridge/core'
import {
  computed,
  inject,
  onBeforeUpdate,
  onMounted,
  onScopeDispose,
  shallowRef,
  toValue,
  watchEffect,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'

import { BRIDGE_KEY, CONTROLS_KEY, SAFE_AREA_INSETS_KEY } from './keys'

export function useBridge(): Bridge {
  const bridge = inject(BRIDGE_KEY, null)
  if (!bridge) throw new Error('useBridge must be used inside createUnibridge() or <UnibridgeProvider>')
  return bridge
}

function useControls() {
  const controls = inject(CONTROLS_KEY, null)
  if (!controls) {
    throw new Error('Controls composables must be used inside createUnibridge() or <UnibridgeProvider>')
  }
  return controls
}

/** Live bridge state (status, platform, launch, error). */
export function useBridgeState(): Readonly<ShallowRef<BridgeState>> {
  const bridge = useBridge()
  const state = shallowRef(bridge.getState())
  const off = bridge.subscribe(() => {
    state.value = bridge.getState()
  })
  onScopeDispose(off)
  return state
}

/** Launch data, or `undefined` until the bridge is ready. */
export function useLaunch(): ComputedRef<LaunchInfo | undefined> {
  const state = useBridgeState()
  return computed(() => state.value.launch)
}

/** The feature when the connected platform supports it; `undefined` otherwise or before ready. */
export function useFeature<K extends FeatureName>(name: K): ComputedRef<FeatureMap[K] | undefined> {
  const bridge = useBridge()
  const state = useBridgeState()
  return computed(() => (state.value.status === 'ready' ? bridge.feature(name) : undefined))
}

/** Current color scheme, kept in sync with the platform. `undefined` until the bridge is ready. */
export function useColorScheme(): Readonly<ShallowRef<ColorScheme | undefined>> {
  const theme = useFeature('theme')
  const scheme = shallowRef<ColorScheme | undefined>(undefined)

  watchEffect((onCleanup) => {
    const feature = theme.value
    if (!feature) {
      scheme.value = undefined
      return
    }
    scheme.value = feature.colorScheme()
    const off = feature.subscribe(() => {
      scheme.value = feature.colorScheme()
    })
    onCleanup(off)
  })

  return scheme
}

/**
 * Host theme colors when the platform publishes a palette.
 * `undefined` until ready, or when the host only reports light/dark.
 */
export function useThemeColors(): Readonly<ShallowRef<ThemeColors | undefined>> {
  const theme = useFeature('theme')
  const colors = shallowRef<ThemeColors | undefined>(undefined)

  watchEffect((onCleanup) => {
    const feature = theme.value
    if (!feature) {
      colors.value = undefined
      return
    }
    colors.value = feature.colors()
    const off = feature.subscribe(() => {
      colors.value = feature.colors()
    })
    onCleanup(off)
  })

  return colors
}

function sameSafeArea(a: SafeArea, b: SafeArea): boolean {
  return (
    a.source === b.source &&
    a.device.top === b.device.top &&
    a.device.right === b.device.right &&
    a.device.bottom === b.device.bottom &&
    a.device.left === b.device.left &&
    a.content.top === b.content.top &&
    a.content.right === b.content.right &&
    a.content.bottom === b.content.bottom &&
    a.content.left === b.content.left &&
    a.total.top === b.total.top &&
    a.total.right === b.total.right &&
    a.total.bottom === b.total.bottom &&
    a.total.left === b.total.left
  )
}

/**
 * Layered safe-area snapshot (override → host → CSS env → none).
 * CSS env pixels are applied only after mount so the first client snapshot can match SSR.
 */
export function useSafeArea(): Readonly<ShallowRef<SafeArea>> {
  const bridge = useBridge()
  const override = inject(SAFE_AREA_INSETS_KEY, undefined)
  const feature = useFeature('safeArea')
  const allowCss = shallowRef(false)
  const area = shallowRef(resolveSafeArea({ host: undefined, override, css: undefined }))

  onMounted(() => {
    allowCss.value = true
  })

  function refresh(): void {
    const host = feature.value?.get()
    const css = allowCss.value ? readCssSafeArea(typeof window === 'undefined' ? undefined : window) : undefined
    const next = resolveSafeArea({ host, override, css })
    if (!sameSafeArea(area.value, next)) area.value = next
  }

  watchEffect((onCleanup) => {
    void feature.value
    void allowCss.value
    refresh()
    const offBridge = bridge.subscribe(refresh)
    const offFeature = feature.value?.subscribe(refresh)
    onCleanup(() => {
      offBridge()
      offFeature?.()
    })
  })

  return area
}

const PENDING_BACK = Object.freeze({ mode: 'pending' as const, visible: false, press: () => {} })
const PENDING_BUTTON = Object.freeze({
  mode: 'pending' as const,
  visible: false,
  text: '',
  disabled: false,
  loading: false,
  press: () => {},
})
const PENDING_DIALOG = Object.freeze({ mode: 'pending' as const, current: null })

function pendingSnapshot<K extends ControlName>(name: K): ControlStateMap[K] {
  if (name === 'dialog') return PENDING_DIALOG as ControlStateMap[K]
  if (name === 'backButton') return PENDING_BACK as ControlStateMap[K]
  return PENDING_BUTTON as ControlStateMap[K]
}

function snapshotsEqual<K extends ControlName>(name: K, a: ControlStateMap[K], b: ControlStateMap[K]): boolean {
  if (a.mode !== b.mode) return false
  if (name === 'dialog') {
    return (a as ControlStateMap['dialog']).current === (b as ControlStateMap['dialog']).current
  }
  if (name === 'backButton') {
    return (a as ControlStateMap['backButton']).visible === (b as ControlStateMap['backButton']).visible
  }
  const left = a as ControlStateMap['mainButton']
  const right = b as ControlStateMap['mainButton']
  return (
    left.visible === right.visible &&
    left.text === right.text &&
    left.disabled === right.disabled &&
    left.loading === right.loading &&
    left.color === right.color &&
    left.textColor === right.textColor &&
    left.position === right.position
  )
}

/** Live snapshot of a host control store (`backButton`, `mainButton`, `secondaryButton`, `dialog`). */
export function useControl<K extends ControlName>(name: K): Readonly<ShallowRef<ControlStateMap[K]>> {
  const controls = useControls()
  const control = controls[name]
  const state = shallowRef(pendingSnapshot(name)) as Ref<ControlStateMap[K]>

  function pull(): void {
    const next = control.getSnapshot() as ControlStateMap[K]
    if (!snapshotsEqual(name, state.value, next)) state.value = next
  }

  pull()
  const off = control.subscribe(pull)
  onScopeDispose(off)
  return state
}

/** Acquires the LIFO `mainButton` while `config` is non-null; updates in place without flicker. */
export function useMainButton(config: MaybeRefOrGetter<ButtonConfig | null | undefined>): void {
  useButtonControl('mainButton', config)
}

/** Acquires the LIFO `secondaryButton` while `config` is non-null; updates in place without flicker. */
export function useSecondaryButton(config: MaybeRefOrGetter<ButtonConfig | null | undefined>): void {
  useButtonControl('secondaryButton', config)
}

function useButtonControl(
  name: 'mainButton' | 'secondaryButton',
  config: MaybeRefOrGetter<ButtonConfig | null | undefined>,
): void {
  const controls = useControls()
  let handle: ReturnType<(typeof controls)['mainButton']['acquire']> | null = null

  watchEffect(() => {
    const value = toValue(config)
    if (value == null) {
      handle?.release()
      handle = null
      return
    }
    if (!handle) handle = controls[name].acquire(value)
    else handle.update(value)
  })

  onScopeDispose(() => {
    handle?.release()
    handle = null
  })
}

/**
 * Shows the host back button while mounted and runs `handler` on press.
 * Uses the LIFO `backButton` controller (native or fallback).
 */
export function useBackButton(handler: () => void, enabled: MaybeRefOrGetter<boolean> = true): void {
  const controls = useControls()
  let latestHandler = handler
  let handle: ReturnType<typeof controls.backButton.acquire> | null = null

  onBeforeUpdate(() => {
    latestHandler = handler
  })

  watchEffect(() => {
    const on = toValue(enabled)
    if (!on) {
      handle?.release()
      handle = null
      return
    }
    if (!handle) {
      handle = controls.backButton.acquire({
        onClick: () => latestHandler(),
      })
    }
  })

  onScopeDispose(() => {
    handle?.release()
    handle = null
  })
}

/** Stable `{ alert, confirm, show }` bound to the `dialog` controller. */
export function useDialog(): DialogFeature {
  const controls = useControls()
  return {
    alert: (message: string) => controls.dialog.alert(message),
    confirm: (message: string) => controls.dialog.confirm(message),
    show: (request) => controls.dialog.show(request),
  }
}
