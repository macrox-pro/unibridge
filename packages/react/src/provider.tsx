import { createBridge, syncSafeAreaCss } from '@unibridge/core'
import type { Bridge, CreateBridgeOptions, Insets } from '@unibridge/core'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { BridgeContext, SafeAreaInsetsContext } from './context'

export interface UnibridgeSafeAreaOptions {
  /** Sync `--ub-safe-*` CSS custom properties onto `document.documentElement`. Default `false`. */
  cssVars?: boolean
  /** Partial inset overrides applied by `useSafeArea` and `syncSafeAreaCss`. */
  insets?: Partial<Insets>
}

export interface UnibridgeProviderProps {
  /** Ready-made bridge. Takes precedence over `options`. */
  bridge?: Bridge
  /** Options for the bridge the provider creates itself (read once, on mount). */
  options?: CreateBridgeOptions
  /** Start connecting on mount. Default `true`. */
  autoConnect?: boolean
  /** Layered safe-area options (overrides + optional CSS custom properties). */
  safeArea?: UnibridgeSafeAreaOptions
  children?: ReactNode
}

export function UnibridgeProvider({ bridge, options, autoConnect = true, safeArea, children }: UnibridgeProviderProps) {
  // `options` is read once on mount; pass a ready-made `bridge` to change it later.
  const [created] = useState(() => (bridge ? undefined : createBridge(options)))
  const instance = bridge ?? created
  if (!instance) throw new Error('UnibridgeProvider needs a `bridge` prop from the first render onward')

  useEffect(() => {
    if (autoConnect)
      instance.connect().catch(() => {
        // The failure is exposed through `useBridgeState().error`.
      })
  }, [instance, autoConnect])

  useEffect(() => {
    if (!safeArea?.cssVars) return undefined
    return syncSafeAreaCss(instance, document.documentElement, safeArea.insets)
  }, [instance, safeArea?.cssVars, safeArea?.insets])

  return (
    <BridgeContext value={instance}>
      <SafeAreaInsetsContext value={safeArea?.insets}>{children}</SafeAreaInsetsContext>
    </BridgeContext>
  )
}
