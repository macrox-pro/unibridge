import type { Bridge, Insets } from '@unibridge/core'
import { createContext } from 'react'

export const BridgeContext = createContext<Bridge | null>(null)

/** Provider-level safe-area override (`safeArea.insets`). */
export const SafeAreaInsetsContext = createContext<Partial<Insets> | undefined>(undefined)
