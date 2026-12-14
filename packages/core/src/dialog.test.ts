import { describe, expect, it } from 'vitest'

import { assertDialog } from './dialog'

describe('assertDialog', () => {
  it('rejects a message outside 1..256 characters', () => {
    expect(() => assertDialog({ message: '' })).toThrow(expect.objectContaining({ code: 'invalid_argument' }))
    expect(() => assertDialog({ message: 'x'.repeat(257) })).toThrow(
      expect.objectContaining({ code: 'invalid_argument' }),
    )
  })

  it('requires text on default and destructive buttons', () => {
    expect(() => assertDialog({ message: 'Hi', buttons: [{ id: 'go', style: 'default' }] })).toThrow(
      expect.objectContaining({ code: 'invalid_argument' }),
    )
    expect(() => assertDialog({ message: 'Hi', buttons: [{ id: 'ok', style: 'ok' }] })).not.toThrow()
  })
})
