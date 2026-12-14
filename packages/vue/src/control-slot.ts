import type { ControlName, ControlStateMap, Controls } from '@unibridge/core'
import { defineComponent, inject, onScopeDispose, shallowRef, type PropType, type VNodeChild } from 'vue'

import { CONTROLS_KEY } from './keys'

function sameControlSnapshot<K extends ControlName>(name: K, a: ControlStateMap[K], b: ControlStateMap[K]): boolean {
  if (a.mode !== b.mode) return false
  if (name === 'dialog') {
    return (a as ControlStateMap['dialog']).current === (b as ControlStateMap['dialog']).current
  }
  if (name === 'backButton') {
    return (a as ControlStateMap['backButton']).visible === (b as ControlStateMap['backButton']).visible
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

const PENDING_BACK = Object.freeze({ mode: 'pending' as const, visible: false, press: () => {} })
const PENDING_BUTTON = Object.freeze({
  mode: 'pending' as const,
  visible: false,
  text: '',
  disabled: false,
  loading: false,
  press: () => {},
})
const PENDING_DIALOG = Object.freeze({ mode: 'pending' as const, current: null })

function pendingSnapshot<K extends ControlName>(name: K): ControlStateMap[K] {
  if (name === 'dialog') return PENDING_DIALOG as ControlStateMap[K]
  if (name === 'backButton') return PENDING_BACK as ControlStateMap[K]
  return PENDING_BUTTON as ControlStateMap[K]
}

/**
 * Layout-owned fallback outlet. Renders nothing when `mode !== 'fallback'`
 * or the control is inactive (`visible === false` / `current === null`).
 */
export const ControlSlot = defineComponent({
  name: 'UnibridgeControlSlot',
  props: {
    name: {
      type: String as PropType<ControlName>,
      required: true,
    },
  },
  setup(props, { slots }) {
    const controls = inject(CONTROLS_KEY, null)
    if (!controls) throw new Error('ControlSlot must be used inside createUnibridge() or <UnibridgeProvider>')

    const name = props.name
    const control = controls[name]
    const state = shallowRef(pendingSnapshot(name))

    const offSlot = control.registerSlot()
    const offRenderer = name === 'dialog' ? controls.dialog.registerRenderer() : undefined
    onScopeDispose(() => {
      offSlot()
      offRenderer?.()
    })

    function pull(): void {
      const next = control.getSnapshot()
      if (!sameControlSnapshot(name, state.value, next)) state.value = next
    }
    pull()
    const off = control.subscribe(pull)
    onScopeDispose(off)

    return (): VNodeChild => {
      const snap = state.value
      if (snap.mode !== 'fallback') return null
      if (name === 'dialog') {
        if ((snap as ControlStateMap['dialog']).current === null) return null
      } else if (!(snap as ControlStateMap['backButton'] | ControlStateMap['mainButton']).visible) {
        return null
      }
      const content = slots.default?.(snap)
      return content ?? null
    }
  },
})

/** Helper for provider outlets that need the same inactive/mode gate. */
export function shouldRenderFallback<K extends ControlName>(
  name: K,
  state: ControlStateMap[K],
  hasSlot: boolean,
): boolean {
  if (hasSlot) return false
  if (state.mode !== 'fallback') return false
  if (name === 'dialog') return (state as ControlStateMap['dialog']).current !== null
  return (state as ControlStateMap['backButton'] | ControlStateMap['mainButton']).visible
}

export function subscribeControlOutlet(controls: Controls, name: ControlName, onChange: () => void): () => void {
  return controls[name].subscribe(onChange)
}
