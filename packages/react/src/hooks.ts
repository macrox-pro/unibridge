import { readCssSafeArea, resolveSafeArea } from '@unibridge/core'
import type {
  Bridge,
  BridgeState,
  ButtonConfig,
  ColorScheme,
  ControlName,
  ControlStateMap,
  DialogFeature,
  FeatureMap,
  FeatureName,
  SafeArea,
  ThemeColors,
} from '@unibridge/core'
import { useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'

import { BridgeContext, ControlsContext, SafeAreaInsetsContext } from './context'

const subscribeClient = () => () => {}
const clientTrue = () => true
const clientFalse = () => false

export function useBridge(): Bridge {
  const bridge = useContext(BridgeContext)
  if (!bridge) throw new Error('useBridge must be used inside <UnibridgeProvider>')
  return bridge
}

/** Live bridge state (status, platform, launch, error). */
export function useBridgeState(): BridgeState {
  const bridge = useBridge()
  return useSyncExternalStore(bridge.subscribe, bridge.getState, bridge.getState)
}

/** Launch data, or `undefined` until the bridge is ready. */
export function useLaunch() {
  return useBridgeState().launch
}

/** The feature when the connected platform supports it; `undefined` otherwise or before ready. */
export function useFeature<K extends FeatureName>(name: K): FeatureMap[K] | undefined {
  const bridge = useBridge()
  const { status } = useBridgeState()
  return status === 'ready' ? bridge.feature(name) : undefined
}

/** Current color scheme, kept in sync with the platform. `undefined` until the bridge is ready. */
export function useColorScheme(): ColorScheme | undefined {
  const theme = useFeature('theme')
  const subscribe = useCallback((onChange: () => void) => theme?.subscribe(onChange) ?? (() => {}), [theme])
  const getSnapshot = useCallback(() => theme?.colorScheme(), [theme])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Host theme colors when the platform publishes a palette.
 * `undefined` until ready, or when the host only reports light/dark.
 */
export function useThemeColors(): ThemeColors | undefined {
  const theme = useFeature('theme')
  const subscribe = useCallback((onChange: () => void) => theme?.subscribe(onChange) ?? (() => {}), [theme])
  const getSnapshot = useCallback(() => theme?.colors(), [theme])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Layered safe-area snapshot (override → host → CSS env → none).
 * Measured CSS pixels are applied only after hydration so the first client
 * snapshot matches the server snapshot.
 */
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

export function useSafeArea(): SafeArea {
  const bridge = useBridge()
  const override = useContext(SafeAreaInsetsContext)
  const feature = useFeature('safeArea')
  // false during SSR/hydration, true on the client after hydration switches snapshots
  const allowCss = useSyncExternalStore(subscribeClient, clientTrue, clientFalse)
  const cacheRef = useRef<{ key: string; value: SafeArea } | undefined>(undefined)

  const subscribe = useCallback(
    (onChange: () => void) => {
      const offBridge = bridge.subscribe(onChange)
      const offFeature = feature?.subscribe(() => onChange())
      return () => {
        offBridge()
        offFeature?.()
      }
    },
    [bridge, feature],
  )

  const getSnapshot = useCallback(() => {
    const host = feature?.get()
    const css = allowCss ? readCssSafeArea(typeof window === 'undefined' ? undefined : window) : undefined
    const next = resolveSafeArea({ host, override, css })
    const key = `${allowCss}:${override?.top}:${override?.right}:${override?.bottom}:${override?.left}`
    const cached = cacheRef.current
    if (cached && cached.key === key && sameSafeArea(cached.value, next)) return cached.value
    cacheRef.current = { key, value: next }
    return next
  }, [feature, override, allowCss])

  const getServerSnapshot = useCallback(() => {
    const next = resolveSafeArea({ host: undefined, override, css: undefined })
    const key = `server:${override?.top}:${override?.right}:${override?.bottom}:${override?.left}`
    const cached = cacheRef.current
    if (cached && cached.key === key && sameSafeArea(cached.value, next)) return cached.value
    cacheRef.current = { key, value: next }
    return next
  }, [override])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

function useControls() {
  const controls = useContext(ControlsContext)
  if (!controls) throw new Error('Controls hooks must be used inside <UnibridgeProvider>')
  return controls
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

/** Live snapshot of a host control store (`backButton`, `mainButton`, `secondaryButton`, `dialog`). */
export function useControl<K extends ControlName>(name: K): ControlStateMap[K] {
  const controls = useControls()
  const control = controls[name]
  const cacheRef = useRef<ControlStateMap[K] | undefined>(undefined)

  const getSnapshot = useCallback((): ControlStateMap[K] => {
    const next = control.getSnapshot() as ControlStateMap[K]
    const cached = cacheRef.current
    if (cached && cached === next) return cached
    if (cached && snapshotsEqual(name, cached, next)) return cached
    cacheRef.current = next
    return next
  }, [control, name])

  const getServerSnapshot = useCallback(() => pendingSnapshot(name), [name])

  return useSyncExternalStore(control.subscribe, getSnapshot, getServerSnapshot)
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

/** Acquires the LIFO `mainButton` while `config` is non-null; updates in place without flicker. */
export function useMainButton(config: ButtonConfig | null | undefined): void {
  useButtonControl('mainButton', config)
}

/** Acquires the LIFO `secondaryButton` while `config` is non-null; updates in place without flicker. */
export function useSecondaryButton(config: ButtonConfig | null | undefined): void {
  useButtonControl('secondaryButton', config)
}

function useButtonControl(name: 'mainButton' | 'secondaryButton', config: ButtonConfig | null | undefined): void {
  const controls = useControls()
  const handleRef = useRef<ReturnType<typeof controls.mainButton.acquire> | null>(null)
  const active = config != null

  // Release on unmount or when config becomes nullish (presence only — not identity).
  useEffect(() => {
    if (!active) {
      handleRef.current?.release()
      handleRef.current = null
    }
    return () => {
      handleRef.current?.release()
      handleRef.current = null
    }
  }, [active])

  // Acquire once, then update in place so inline config objects do not flicker.
  useEffect(() => {
    if (!config) return
    if (!handleRef.current) handleRef.current = controls[name].acquire(config)
    else handleRef.current.update(config)
  })
}

/**
 * Shows the host back button while mounted and runs `handler` on press.
 * Uses the LIFO `backButton` controller (native or fallback).
 */
export function useBackButton(handler: () => void, enabled = true): void {
  const controls = useControls()
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled) return undefined
    const handle = controls.backButton.acquire({
      onClick: () => handlerRef.current(),
    })
    return () => handle.release()
  }, [controls, enabled])
}

/** Stable `{ alert, confirm, show }` bound to the `dialog` controller. */
export function useDialog(): DialogFeature {
  const controls = useControls()
  return useMemo(
    () => ({
      alert: (message: string) => controls.dialog.alert(message),
      confirm: (message: string) => controls.dialog.confirm(message),
      show: (request) => controls.dialog.show(request),
    }),
    [controls],
  )
}
