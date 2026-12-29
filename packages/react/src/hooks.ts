import {
  readBrowserViewport,
  readCssSafeArea,
  resolveSafeArea,
  resolveViewport,
  THEME_COLOR_SLOTS,
} from '@unibridge/core'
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
  FullscreenSnapshot,
  SafeArea,
  ThemeColors,
  ViewportSnapshot,
} from '@unibridge/core'
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react'

import { BridgeContext, ControlsContext, SafeAreaInsetsContext, ViewportOverrideContext } from './context'
import { pendingControlState, sameButtonConfig, sameControlState } from './control-snapshot'

/** Commit-phase callbacks; on the server there is no paint, so fall back to a passive effect. */
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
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
 * The snapshot is value-stable: a host that rebuilds an equal palette object does not
 * re-render subscribers.
 */
export function useThemeColors(): ThemeColors | undefined {
  const theme = useFeature('theme')
  const cacheRef = useRef<{ value: ThemeColors | undefined } | undefined>(undefined)
  const subscribe = useCallback((onChange: () => void) => theme?.subscribe(onChange) ?? (() => {}), [theme])
  const getSnapshot = useCallback((): ThemeColors | undefined => {
    const next = theme?.colors()
    const cached = cacheRef.current?.value
    if (cached !== undefined && next !== undefined && THEME_COLOR_SLOTS.every((slot) => cached[slot] === next[slot])) {
      return cached
    }
    cacheRef.current = { value: next }
    return next
  }, [theme])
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

function sameViewport(a: ViewportSnapshot | undefined, b: ViewportSnapshot | undefined): boolean {
  if (a === b) return true
  return a !== undefined && b !== undefined && a.width === b.width && a.height === b.height
}

/**
 * Visible app viewport snapshot in CSS pixels (override → host → browser per axis).
 * `undefined` until both dimensions are valid. Browser fallback is read only after
 * hydration so the first client snapshot matches the server snapshot.
 */
export function useViewport(): ViewportSnapshot | undefined {
  const bridge = useBridge()
  const override = useContext(ViewportOverrideContext)
  const feature = useFeature('viewport')
  // false during SSR/hydration, true on the client after hydration switches snapshots
  const allowBrowser = useSyncExternalStore(subscribeClient, clientTrue, clientFalse)
  const cacheRef = useRef<ViewportSnapshot | undefined>(undefined)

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
    const browser = allowBrowser ? readBrowserViewport(typeof window === 'undefined' ? undefined : window) : undefined
    const next = resolveViewport({ override, host, browser })
    const cached = cacheRef.current
    if (sameViewport(cached, next)) return cached
    cacheRef.current = next
    return next
  }, [feature, override, allowBrowser])

  const getServerSnapshot = useCallback(() => {
    const next = resolveViewport({ override })
    const cached = cacheRef.current
    if (sameViewport(cached, next)) return cached
    cacheRef.current = next
    return next
  }, [override])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * Source-scoped fullscreen presentation state. `undefined` during SSR, initial
 * hydration and while the active source is unknown. Snapshots are stable for
 * equal boolean/scope pairs and update when the source scope changes.
 */
export function useFullscreen(): FullscreenSnapshot | undefined {
  const feature = useFeature('fullscreen')
  const cacheRef = useRef<FullscreenSnapshot | undefined>(undefined)
  const subscribe = useCallback((onChange: () => void) => feature?.subscribe(onChange) ?? (() => {}), [feature])
  const getSnapshot = useCallback(() => {
    const next = feature?.get()
    const cached = cacheRef.current
    if (
      cached !== undefined &&
      next !== undefined &&
      cached.fullscreen === next.fullscreen &&
      cached.scope === next.scope
    ) {
      return cached
    }
    cacheRef.current = next
    return next
  }, [feature])
  const getServerSnapshot = useCallback(() => undefined, [])
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

function useControls() {
  const controls = useContext(ControlsContext)
  if (!controls) throw new Error('Controls hooks must be used inside <UnibridgeProvider>')
  return controls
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
    if (cached && sameControlState(name, cached, next)) return cached
    cacheRef.current = next
    return next
  }, [control, name])

  const getServerSnapshot = useCallback(() => pendingControlState(name), [name])

  return useSyncExternalStore(control.subscribe, getSnapshot, getServerSnapshot)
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
  // Display fields of the config the handle currently holds (onClick excluded).
  const pushedRef = useRef<ButtonConfig | null>(null)
  // Latest config; the stable wrapper always dispatches to it. Written in a commit-phase
  // effect so a later same-component layout effect still sees the freshest handler.
  const latestRef = useRef<ButtonConfig | null>(null)
  const stableOnClick = useRef<() => void>(() => {})
  useIsomorphicLayoutEffect(() => {
    latestRef.current = config ?? null
    stableOnClick.current = () => latestRef.current?.onClick()
  })
  const active = config != null

  // Release on unmount or when config becomes nullish (presence only — not identity).
  useEffect(() => {
    if (!active) {
      handleRef.current?.release()
      handleRef.current = null
      pushedRef.current = null
    }
    return () => {
      handleRef.current?.release()
      handleRef.current = null
      pushedRef.current = null
    }
  }, [active])

  // Acquire once, then update only when a display field changed; inline objects that differ
  // only in onClick identity do not re-drive the native button.
  useEffect(() => {
    if (!config) return
    const pushed = pushedRef.current
    if (pushed && sameButtonConfig(pushed, config)) return
    const wrapped: ButtonConfig = { ...config, onClick: () => stableOnClick.current() }
    if (!handleRef.current) handleRef.current = controls[name].acquire(wrapped)
    else handleRef.current.update(wrapped)
    pushedRef.current = config
  })
}

/**
 * Shows the host back button while mounted and runs `handler` on press.
 * Uses the LIFO `backButton` controller (native or fallback).
 */
export function useBackButton(handler: () => void, enabled = true): void {
  const controls = useControls()
  const handlerRef = useRef(handler)
  useIsomorphicLayoutEffect(() => {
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
