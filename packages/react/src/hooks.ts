import type { Bridge, BridgeState, ColorScheme, FeatureMap, FeatureName } from '@unibridge/core'
import { useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react'

import { BridgeContext } from './context'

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
