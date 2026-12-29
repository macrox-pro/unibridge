import type { Bridge, Controls, Insets, ViewportSnapshot } from '@unibridge/core'
import { createContext } from 'react'

export const BridgeContext = createContext<Bridge | null>(null)

/** Provider-level safe-area override (`safeArea.insets`). */
export const SafeAreaInsetsContext = createContext<Partial<Insets> | undefined>(undefined)

/** Provider-level viewport override (`viewport`). */
export const ViewportOverrideContext = createContext<Partial<ViewportSnapshot> | undefined>(undefined)

/** Headless controls store created by `<UnibridgeProvider>`. */
export const ControlsContext = createContext<Controls | null>(null)
