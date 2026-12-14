import type { ControlName, ControlStateMap } from '@unibridge/core'
import { useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { ControlsContext } from './context'

export interface ControlSlotProps<K extends ControlName> {
  name: K
  render: (state: ControlStateMap[K]) => ReactNode
}

const PENDING_BACK = Object.freeze({
  mode: 'pending' as const,
  visible: false,
  press: () => {},
})

const PENDING_BUTTON = Object.freeze({
  mode: 'pending' as const,
  visible: false,
  text: '',
  disabled: false,
  loading: false,
  press: () => {},
})

const PENDING_DIALOG = Object.freeze({
  mode: 'pending' as const,
  current: null,
})

function serverSnapshot<K extends ControlName>(name: K): ControlStateMap[K] {
  if (name === 'dialog') return PENDING_DIALOG as ControlStateMap[K]
  if (name === 'backButton') return PENDING_BACK as ControlStateMap[K]
  return PENDING_BUTTON as ControlStateMap[K]
}

/**
 * Layout-owned fallback outlet. Renders `null` when `mode !== 'fallback'`
 * or the control is inactive (`visible === false` / `current === null`).
 */
export function ControlSlot<K extends ControlName>({ name, render }: ControlSlotProps<K>) {
  const controls = useContext(ControlsContext)
  if (!controls) throw new Error('ControlSlot must be used inside <UnibridgeProvider>')

  const control = controls[name]
  const cacheRef = useRef<ControlStateMap[K] | undefined>(undefined)

  useEffect(() => control.registerSlot(), [control])

  const subscribe = control.subscribe
  const getSnapshot = (): ControlStateMap[K] => {
    const next = control.getSnapshot() as ControlStateMap[K]
    const cached = cacheRef.current
    if (cached && sameControlSnapshot(name, cached, next)) return cached
    cacheRef.current = next
    return next
  }
  const getServerSnapshot = (): ControlStateMap[K] => serverSnapshot(name)

  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (state.mode !== 'fallback') return null
  if (name === 'dialog') {
    if ((state as ControlStateMap['dialog']).current === null) return null
  } else if (!(state as ControlStateMap['backButton'] | ControlStateMap['mainButton']).visible) {
    return null
  }

  return <>{render(state)}</>
}

function sameControlSnapshot<K extends ControlName>(name: K, a: ControlStateMap[K], b: ControlStateMap[K]): boolean {
  if (a.mode !== b.mode) return false
  if (name === 'dialog') {
    const left = a as ControlStateMap['dialog']
    const right = b as ControlStateMap['dialog']
    return left.current === right.current
  }
  if (name === 'backButton') {
    const left = a as ControlStateMap['backButton']
    const right = b as ControlStateMap['backButton']
    return left.visible === right.visible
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
