import type { ButtonConfig, ControlName, ControlStateMap } from '@unibridge/core'

const PENDING_BACK: ControlStateMap['backButton'] = Object.freeze({
  mode: 'pending',
  visible: false,
  press: () => {},
})

const PENDING_BUTTON: ControlStateMap['mainButton'] = Object.freeze({
  mode: 'pending',
  visible: false,
  text: '',
  disabled: false,
  loading: false,
  press: () => {},
})

const PENDING_DIALOG: ControlStateMap['dialog'] = Object.freeze({ mode: 'pending', current: null })

/** Deterministic pre-connect snapshot for server rendering. */
export function pendingControlState<K extends ControlName>(name: K): ControlStateMap[K] {
  if (name === 'dialog') return PENDING_DIALOG as ControlStateMap[K]
  if (name === 'backButton') return PENDING_BACK as ControlStateMap[K]
  return PENDING_BUTTON as ControlStateMap[K]
}

/** Semantic snapshot equality: true when a subscriber would render the same output. */
export function sameControlState<K extends ControlName>(
  name: K,
  a: ControlStateMap[K],
  b: ControlStateMap[K],
): boolean {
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

/**
 * Display-field equality for `ButtonConfig`. `onClick` is intentionally ignored: callers
 * route the handler through a stable wrapper, so a re-render with a fresh inline handler
 * must not re-drive the native button.
 */
export function sameButtonConfig(a: ButtonConfig, b: ButtonConfig): boolean {
  return (
    a.text === b.text &&
    a.visible === b.visible &&
    a.disabled === b.disabled &&
    a.loading === b.loading &&
    a.color === b.color &&
    a.textColor === b.textColor &&
    a.position === b.position
  )
}
