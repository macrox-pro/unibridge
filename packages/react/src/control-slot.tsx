import type { ControlName, ControlStateMap } from '@unibridge/core'
import { useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { sameControlState, pendingControlState } from './control-snapshot'
import { ControlsContext } from './context'

export interface ControlSlotProps<K extends ControlName> {
  name: K
  render: (state: ControlStateMap[K]) => ReactNode
}

/** Layout effects run before paint; on the server there is no paint, so fall back. */
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

/**
 * Layout-owned fallback outlet. Renders `null` when `mode !== 'fallback'`
 * or the control is inactive (`visible === false` / `current === null`).
 */
export function ControlSlot<K extends ControlName>({ name, render }: ControlSlotProps<K>) {
  const controls = useContext(ControlsContext)
  if (!controls) throw new Error('ControlSlot must be used inside <UnibridgeProvider>')

  const control = controls[name]
  const cacheRef = useRef<ControlStateMap[K] | undefined>(undefined)

  // Register during the commit phase so the provider fallback never paints a duplicate frame.
  useIsomorphicLayoutEffect(() => control.registerSlot(), [control])

  const subscribe = control.subscribe
  const getSnapshot = (): ControlStateMap[K] => {
    const next = control.getSnapshot() as ControlStateMap[K]
    const cached = cacheRef.current
    if (cached && sameControlState(name, cached, next)) return cached
    cacheRef.current = next
    return next
  }
  const getServerSnapshot = (): ControlStateMap[K] => pendingControlState(name)

  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (state.mode !== 'fallback') return null
  if (name === 'dialog') {
    if ((state as ControlStateMap['dialog']).current === null) return null
  } else if (!(state as ControlStateMap['backButton'] | ControlStateMap['mainButton']).visible) {
    return null
  }

  return <>{render(state)}</>
}
