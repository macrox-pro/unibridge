import { describe, expect, it } from 'vitest'

import { docsHref, isRealMiniAppHost, parseMockQuery, previewAllowed } from './host-preview'

function fakeWindow(parts: { search?: string; hash?: string; session?: Record<string, string> }): Window {
  const store = new Map(Object.entries(parts.session ?? {}))
  return {
    location: {
      search: parts.search ?? '',
      hash: parts.hash ?? '',
    },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
    },
  } as unknown as Window
}

describe('host preview', () => {
  it('treats Telegram, VK, OK, and MAX launch signals as a real host', () => {
    expect(isRealMiniAppHost(fakeWindow({ hash: '#tgWebAppPlatform=web' }))).toBe(true)
    expect(isRealMiniAppHost(fakeWindow({ search: '?vk_app_id=1&sign=abc' }))).toBe(true)
    expect(isRealMiniAppHost(fakeWindow({ search: '?vk_app_id=1&sign=abc&vk_client=ok' }))).toBe(true)
    expect(isRealMiniAppHost(fakeWindow({ hash: '#WebAppPlatform=web' }))).toBe(true)
    expect(isRealMiniAppHost(fakeWindow({ session: { __telegram__initParams: '{"tgWebAppPlatform":"ios"}' } }))).toBe(
      true,
    )
    expect(isRealMiniAppHost(fakeWindow({ session: { 'unibridge:vk-launch': 'vk_app_id=1&sign=abc' } }))).toBe(true)
    expect(isRealMiniAppHost(fakeWindow({ search: '?vk_app_id=1&sign=' }))).toBe(false)
    expect(isRealMiniAppHost(fakeWindow({}))).toBe(false)
  })

  it('allows the host switcher only outside a real mini-app WebView', () => {
    expect(previewAllowed(fakeWindow({}))).toBe(true)
    expect(previewAllowed(fakeWindow({ hash: '#tgWebAppData=user' }))).toBe(false)
  })

  it('parses known mock hosts and warns on an unknown value', () => {
    expect(parseMockQuery('telegram')).toEqual({ mock: 'telegram' })
    expect(parseMockQuery('ok')).toEqual({ mock: 'ok' })
    expect(parseMockQuery('fail')).toEqual({ mock: 'fail' })
    expect(parseMockQuery(null)).toEqual({ mock: null })
    expect(parseMockQuery('nope')).toEqual({
      mock: null,
      warning: 'Unknown mock host "nope". Use telegram, vk, ok, max, browser, or fail.',
    })
  })

  it('builds docs links from the playground base', () => {
    expect(docsHref('/unibridge/playground/', 'platforms/mapping')).toBe('/unibridge/platforms/mapping')
    expect(docsHref('/', '')).toBe('https://macrox-pro.github.io/unibridge/')
  })
})
