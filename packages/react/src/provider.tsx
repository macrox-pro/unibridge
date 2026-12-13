import { createBridge } from '@unibridge/core'
import type { Bridge, CreateBridgeOptions } from '@unibridge/core'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { BridgeContext } from './context'

export interface UnibridgeProviderProps {
  /** Ready-made bridge. Takes precedence over `options`. */
  bridge?: Bridge
  /** Options for the bridge the provider creates itself (read once, on mount). */
  options?: CreateBridgeOptions
  /** Start connecting on mount. Default `true`. */
  autoConnect?: boolean
  children?: ReactNode
}

export function UnibridgeProvider({ bridge, options, autoConnect = true, children }: UnibridgeProviderProps) {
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

  return <BridgeContext value={instance}>{children}</BridgeContext>
}
