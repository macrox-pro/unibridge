import { describe, expect, it } from 'vitest'

import { pendingControlState, sameButtonConfig, sameControlState } from './control-snapshot'

describe('control-snapshot helpers', () => {
  it('pendingControlState returns the frozen pending shape per control', () => {
    expect(pendingControlState('backButton')).toMatchObject({ mode: 'pending', visible: false })
    expect(pendingControlState('mainButton')).toMatchObject({ mode: 'pending', text: '' })
    expect(pendingControlState('dialog')).toMatchObject({ mode: 'pending', current: null })
    expect(pendingControlState('backButton')).toBe(pendingControlState('backButton'))
  })

  it('sameControlState compares the fields a subscriber renders', () => {
    const base = pendingControlState('mainButton')
    const same = { ...base }
    expect(sameControlState('mainButton', base, same)).toBe(true)
    expect(sameControlState('mainButton', base, { ...base, text: 'Save' } as typeof base)).toBe(false)
    const dialog = pendingControlState('dialog')
    expect(sameControlState('dialog', dialog, { ...dialog })).toBe(true)
    const queued = { mode: 'fallback' as const, current: { kind: 'alert' as const, message: 'x', resolve: () => {} } }
    expect(sameControlState('dialog', dialog, queued)).toBe(false)
    expect(sameControlState('dialog', queued, { ...queued, current: { ...queued.current, message: 'y' } })).toBe(false)
  })

  it('sameButtonConfig ignores onClick and compares display fields', () => {
    const onClick = () => {}
    const base = { text: 'Save', visible: true, disabled: false, loading: false, onClick }
    expect(sameButtonConfig(base, { ...base, onClick: () => {} })).toBe(true)
    expect(sameButtonConfig(base, { ...base, text: 'Cancel', onClick })).toBe(false)
    expect(sameButtonConfig(base, { ...base, loading: true })).toBe(false)
    expect(sameButtonConfig(base, { ...base, color: '#2481cc' })).toBe(false)
    expect(sameButtonConfig(base, { ...base, position: 'left' })).toBe(false)
  })
})
