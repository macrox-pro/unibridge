import { describe, expect, it, vi } from 'vitest'

import { createStorage } from './storage'

describe('createStorage', () => {
  it('rejects an empty key without calling the backend', async () => {
    const set = vi.fn(async () => {})
    const storage = createStorage({}, { get: async () => null, set, remove: async () => {} })
    await expect(storage.set('', 'x')).rejects.toMatchObject({ code: 'invalid_argument' })
    expect(set).not.toHaveBeenCalled()
  })

  it('rejects a key that breaks keyPattern', async () => {
    const set = vi.fn(async () => {})
    const storage = createStorage(
      { keyPattern: /^[A-Za-z0-9_-]+$/ },
      { get: async () => null, set, remove: async () => {} },
    )
    await expect(storage.set('a.b', 'x')).rejects.toMatchObject({ code: 'invalid_argument' })
    expect(set).not.toHaveBeenCalled()
  })

  it('rejects an oversized value', async () => {
    const set = vi.fn(async () => {})
    const storage = createStorage(
      { maxValueSize: 4, valueUnit: 'chars' },
      { get: async () => null, set, remove: async () => {} },
    )
    await expect(storage.set('k', '12345')).rejects.toMatchObject({ code: 'invalid_argument' })
    expect(set).not.toHaveBeenCalled()
  })

  it('treats an empty value as absent only when configured', async () => {
    const withFlag = createStorage(
      { emptyValueIsAbsent: true },
      { get: async () => '', set: async () => {}, remove: async () => {} },
    )
    await expect(withFlag.get('k')).resolves.toBeNull()

    const withoutFlag = createStorage({}, { get: async () => '', set: async () => {}, remove: async () => {} })
    await expect(withoutFlag.get('k')).resolves.toBe('')
  })
})
