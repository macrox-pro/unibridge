import { readCssSafeArea, resolveSafeArea } from '@unibridge/core'
import type { Bridge, BridgeState, ColorScheme, FeatureMap, FeatureName, SafeArea } from '@unibridge/core'
import { useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react'

import { BridgeContext, SafeAreaInsetsContext } from './context'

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

/** Shows the platform back button while mounted and runs `handler` on press (when supported). */
export function useBackButton(handler: () => void, enabled = true): void {
  const backButton = useFeature('backButton')
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!backButton || !enabled) return undefined
    backButton.show()
    const off = backButton.onClick(() => handlerRef.current())
    return () => {
      off()
      backButton.hide()
    }
  }, [backButton, enabled])
}
