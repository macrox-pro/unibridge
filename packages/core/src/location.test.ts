import { describe, expect, it } from 'vitest'

import { toLocation } from './location'

describe('toLocation', () => {
  it('maps finite lat, lng and non-negative accuracy', () => {
    expect(toLocation(55.75, 37.62, 12, 'test')).toEqual({ lat: 55.75, lng: 37.62, accuracy: 12 })
    expect(toLocation(0, 0, 0, 'test')).toEqual({ lat: 0, lng: 0, accuracy: 0 })
  })

  it('omits null, negative, or non-finite accuracy', () => {
    expect(toLocation(1, 2, null, 'test')).toEqual({ lat: 1, lng: 2 })
    expect(toLocation(1, 2, -5, 'test')).toEqual({ lat: 1, lng: 2 })
    expect(toLocation(1, 2, Number.NaN, 'test')).toEqual({ lat: 1, lng: 2 })
  })

  it('rejects non-numeric or non-finite coordinates with request_failed', () => {
    for (const [lat, lng] of [
      [Number.NaN, 1],
      [1, Number.POSITIVE_INFINITY],
      ['55', 37],
      [undefined, undefined],
    ]) {
      expect(() => toLocation(lat, lng, 10, 'host')).toThrow(expect.objectContaining({ code: 'request_failed' }))
    }
  })
})
