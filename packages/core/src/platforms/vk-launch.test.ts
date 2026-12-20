import { describe, expect, it, vi } from 'vitest'

import { fakeEnv } from '../test-utils'
import { isOkLaunch, readVkLaunch } from './vk-launch'

const QUERY = 'vk_app_id=1&vk_user_id=7&vk_platform=mobile_iphone&vk_language=ru&sign=abc'

describe('vk launch parameters', () => {
  it('ignores a launch with an empty sign', () => {
    expect(readVkLaunch(fakeEnv({ search: '?vk_app_id=1&sign=' }))).toBeUndefined()
    expect(readVkLaunch(fakeEnv({ search: '?vk_app_id=1' }))).toBeUndefined()
  })

  it('does not rewrite an unchanged cached launch', () => {
    const setItem = vi.fn()
    const env = fakeEnv({
      search: `?${QUERY}`,
      globals: { sessionStorage: { getItem: () => QUERY, setItem } },
    })
    expect(readVkLaunch(env)?.raw).toBe(QUERY)
    expect(readVkLaunch(env)?.raw).toBe(QUERY)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('rewrites the cache when the query changes', () => {
    const setItem = vi.fn()
    const env = fakeEnv({
      search: `?${QUERY}`,
      globals: { sessionStorage: { getItem: () => 'vk_app_id=9&sign=old', setItem } },
    })
    expect(readVkLaunch(env)?.raw).toBe(QUERY)
    expect(setItem).toHaveBeenCalledWith('unibridge:vk-launch', QUERY)
  })

  it('reads a cached launch when the query string is gone', () => {
    const env = fakeEnv({ globals: { sessionStorage: { getItem: () => QUERY, setItem: vi.fn() } } })
    expect(readVkLaunch(env)).toMatchObject({ raw: QUERY })
  })

  it('detects an OK host from vk_client and the _ok platform suffix', () => {
    const byClient = readVkLaunch(fakeEnv({ search: `?${QUERY}&vk_client=ok` }))
    expect(byClient && isOkLaunch(byClient)).toBe(true)
    const byPlatform = readVkLaunch(fakeEnv({ search: `?${QUERY.replace('mobile_iphone', 'mobile_iphone_ok')}` }))
    expect(byPlatform && isOkLaunch(byPlatform)).toBe(true)
    const vk = readVkLaunch(fakeEnv({ search: `?${QUERY}` }))
    expect(vk && isOkLaunch(vk)).toBe(false)
  })
})
