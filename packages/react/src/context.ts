import type { Bridge } from '@unibridge/core'
import { createContext } from 'react'

export const BridgeContext = createContext<Bridge | null>(null)
