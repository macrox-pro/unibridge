import { describe, expect, it } from 'vitest'
import { isUnibridgeError } from './errors'
import { assertShareRequest } from './share'

describe('assertShareRequest', () => {
  it('rejects when both link and text are missing or empty', () => {
    for (const request of [{}, { link: '' }, { text: '  ' }, { link: '', text: '' }] as const) {
      try {
        assertShareRequest(request)
        expect.unreachable()
      } catch (error) {
        expect(isUnibridgeError(error)).toBe(true)
        if (isUnibridgeError(error)) expect(error.code).toBe('invalid_argument')
      }
    }
  })

  it('accepts a non-empty link or text', () => {
    expect(() => assertShareRequest({ link: 'https://example.com' })).not.toThrow()
    expect(() => assertShareRequest({ text: 'hello' })).not.toThrow()
    expect(() => assertShareRequest({ link: 'https://example.com', text: 'hello' })).not.toThrow()
  })
})
