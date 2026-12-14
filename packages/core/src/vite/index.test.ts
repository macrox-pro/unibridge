import { describe, expect, it } from 'vitest'

import { resolvePlatforms, unibridge } from './index'

describe('resolvePlatforms', () => {
  it('keeps every platform by default', () => {
    expect(resolvePlatforms({}, 'production', undefined)).toEqual(['telegram', 'vk', 'max'])
  })

  it('uses the Vite mode when it is a platform id', () => {
    expect(resolvePlatforms({}, 'telegram', undefined)).toEqual(['telegram'])
  })

  it('prefers the option, then the environment variable, then the mode', () => {
    expect(resolvePlatforms({ platforms: ['max'] }, 'telegram', 'vk')).toEqual(['max'])
    expect(resolvePlatforms({}, 'telegram', 'vk, max')).toEqual(['vk', 'max'])
  })

  it('rejects unknown platform ids', () => {
    expect(() => resolvePlatforms({}, 'production', 'icq')).toThrowError(/Unknown platform "icq"/)
  })
})

describe('unibridge plugin', () => {
  it('defines one boolean flag per platform', () => {
    const plugin = unibridge({ platforms: ['vk'] })
    const config = (plugin.config as (c: object, e: { mode: string; command: string }) => { define: object })(
      {},
      { mode: 'production', command: 'build' },
    )
    expect(config.define).toEqual({
      __UNIBRIDGE_TELEGRAM__: 'false',
      __UNIBRIDGE_VK__: 'true',
      __UNIBRIDGE_MAX__: 'false',
    })
  })
})
