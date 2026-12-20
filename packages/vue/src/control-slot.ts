import type { ControlName, ControlStateMap } from '@unibridge/core'
import { defineComponent, inject, onScopeDispose, shallowRef, type PropType, type VNodeChild } from 'vue'

import { pendingControlState, sameControlState } from './control-snapshot'
import { CONTROLS_KEY } from './keys'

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
    const state = shallowRef(pendingControlState(name))

    // A slot renders the dialog surface, so it counts toward `rendererCount` in core.
    const offSlot = control.registerSlot()
    onScopeDispose(() => {
      offSlot()
    })

    function pull(): void {
      const next = control.getSnapshot()
      if (!sameControlState(name, state.value, next)) state.value = next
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
