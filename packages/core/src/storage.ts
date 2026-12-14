import { UnibridgeError } from './errors'
import type { StorageFeature, StorageLimits } from './types'

/** The raw operations of a platform key-value store. */
export interface StorageBackend {
  get(key: string): Promise<string | null | undefined>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

const encoder = typeof TextEncoder === 'undefined' ? undefined : new TextEncoder()

function sizeOf(value: string, unit: 'chars' | 'bytes'): number {
  if (unit === 'chars') return value.length
  return encoder ? encoder.encode(value).length : encodeURIComponent(value).replace(/%[0-9A-F]{2}/gi, '_').length
}

export function assertValidKey(key: unknown, limits: StorageLimits): asserts key is string {
  if (typeof key !== 'string' || key.length === 0) {
    throw new UnibridgeError('invalid_argument', 'Storage key must be a non-empty string')
  }
  if (limits.maxKeyLength !== undefined && key.length > limits.maxKeyLength) {
    throw new UnibridgeError('invalid_argument', `Storage key is longer than ${limits.maxKeyLength} characters`)
  }
  if (limits.keyPattern && !limits.keyPattern.test(key)) {
    throw new UnibridgeError('invalid_argument', `Storage key "${key}" has characters the platform rejects`)
  }
}

export function assertValidValue(value: unknown, limits: StorageLimits): asserts value is string {
  if (typeof value !== 'string') {
    throw new UnibridgeError('invalid_argument', 'Storage value must be a string')
  }
  if (limits.maxValueSize !== undefined) {
    const unit = limits.valueUnit ?? 'chars'
    if (sizeOf(value, unit) > limits.maxValueSize) {
      throw new UnibridgeError('invalid_argument', `Storage value exceeds ${limits.maxValueSize} ${unit}`)
    }
  }
}

/**
 * Wraps a raw backend with argument validation and value normalisation, so every
 * platform presents the same contract.
 */
export function createStorage(limits: StorageLimits, backend: StorageBackend): StorageFeature {
  const frozen = Object.freeze({ ...limits })
  return {
    limits: frozen,
    async get(key) {
      assertValidKey(key, frozen)
      const value = await backend.get(key)
      if (value === null || value === undefined) return null
      if (value === '' && frozen.emptyValueIsAbsent) return null
      return value
    },
    async set(key, value) {
      assertValidKey(key, frozen)
      assertValidValue(value, frozen)
      await backend.set(key, value)
    },
    async remove(key) {
      assertValidKey(key, frozen)
      await backend.remove(key)
    },
  }
}
