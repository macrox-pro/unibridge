import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createBridge } from '../bridge'
import { fakeEnv } from '../test-utils'

const sdk = vi.hoisted(() => ({
  send: vi.fn(),
  subscribe: vi.fn(),
  supports: vi.fn(() => true),
}))
vi.mock('@vkontakte/vk-bridge', () => ({ default: sdk }))

describe('Telegram adapter', () => {
  function telegramEnv(version = '9.1') {
    const WebApp = {
      initData: 'query_id=1&hash=abc',
      initDataUnsafe: { start_param: 'ref', user: { id: 5, first_name: 'Ann', language_code: 'en' } },
      version,
      platform: 'ios',
      colorScheme: 'dark',
      isVersionAtLeast: (required: string) => Number.parseFloat(version) >= Number.parseFloat(required),
      ready: vi.fn(),
      close: vi.fn(),
      openLink: vi.fn(),
      enableClosingConfirmation: vi.fn(),
      disableClosingConfirmation: vi.fn(),
      requestContact: vi.fn((cb: (sent: boolean) => void) => cb(true)),
      onEvent: vi.fn(),
      offEvent: vi.fn(),
      HapticFeedback: { impactOccurred: vi.fn(), notificationOccurred: vi.fn(), selectionChanged: vi.fn() },
      BackButton: { show: vi.fn(), hide: vi.fn(), onClick: vi.fn(), offClick: vi.fn() },
      DeviceStorage: { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() },
    }
    const env = fakeEnv({ hash: '#tgWebAppData=x&tgWebAppPlatform=ios', globals: { Telegram: { WebApp } } })
    return { env, WebApp }
  }

  it('maps launch data and exposes versioned features', async () => {
    const { env, WebApp } = telegramEnv()
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch).toMatchObject({
      platform: 'telegram',
      os: 'ios',
      startParam: 'ref',
      user: { id: '5', firstName: 'Ann' },
      signedPayload: { kind: 'telegram-init-data', raw: 'query_id=1&hash=abc' },
    })
    bridge.require('haptics').impact('soft')
    expect(WebApp.HapticFeedback.impactOccurred).toHaveBeenCalledWith('soft')
    expect(bridge.require('theme').colorScheme()).toBe('dark')
    expect(bridge.require('storage').scope).toBe('device')
  })

  it('hides features the client version cannot provide', async () => {
    const { env } = telegramEnv('6.0')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('haptics')).toBe(false)
    expect(bridge.supports('storage')).toBe(false)
    expect(bridge.supports('lifecycle')).toBe(true)
  })

  it('resolves the phone request without a number (Telegram sends it to the bot)', async () => {
    const { env } = telegramEnv()
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('phone').request()).resolves.toEqual({})
  })

  it('rejects with user_declined when the contact is refused', async () => {
    const { env, WebApp } = telegramEnv()
    WebApp.requestContact.mockImplementation((cb: (sent: boolean) => void) => cb(false))
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('phone').request()).rejects.toMatchObject({ code: 'user_declined' })
  })
})

describe('MAX adapter', () => {
  function maxEnv(platform: string) {
    const WebApp = {
      initData: 'query_id=1&hash=abc',
      initDataUnsafe: { start_param: 'go', user: { id: 9, first_name: 'Bob' } },
      platform,
      version: '26.1',
      ready: vi.fn(),
      close: vi.fn(),
      openLink: vi.fn(),
      enableClosingConfirmation: vi.fn(),
      disableClosingConfirmation: vi.fn(),
      requestContact: vi.fn(async () => ({ phone: '+7000', hash: 'h', auth_date: 5 })),
      HapticFeedback: {
        impactOccurred: vi.fn(async () => {}),
        notificationOccurred: vi.fn(async () => {}),
        selectionChanged: vi.fn(async () => {}),
      },
      BackButton: { show: vi.fn(), hide: vi.fn(), onClick: vi.fn(), offClick: vi.fn() },
      DeviceStorage: {
        setItem: vi.fn(async () => {}),
        getItem: vi.fn(async () => ({ value: 'v' })),
        removeItem: vi.fn(async () => {}),
      },
    }
    return { WebApp, env: fakeEnv({ hash: `#WebAppData=x&WebAppPlatform=${platform}`, globals: { WebApp } }) }
  }

  it('maps launch data and the phone proof', async () => {
    const { env } = maxEnv('ios')
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch).toMatchObject({ platform: 'max', os: 'ios', user: { id: '9' }, startParam: 'go' })
    await expect(bridge.require('phone').request()).resolves.toEqual({
      phone: '+7000',
      proof: { hash: 'h', auth_date: 5 },
    })
    await expect(bridge.require('storage').get('k')).resolves.toBe('v')
  })

  it('offers haptics and storage on mobile clients only', async () => {
    const mobile = createBridge({ env: maxEnv('android').env })
    await mobile.connect()
    expect(mobile.supports('haptics')).toBe(true)

    const desktop = createBridge({ env: maxEnv('desktop').env })
    await desktop.connect()
    expect(desktop.supports('haptics')).toBe(false)
    expect(desktop.supports('storage')).toBe(false)
  })
})

describe('VK and OK adapter', () => {
  beforeEach(() => {
    sdk.send.mockReset()
    sdk.subscribe.mockReset()
    sdk.supports.mockReset()
    sdk.supports.mockReturnValue(true)
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan', last_name: 'P', photo_200: 'p.png' }
      if (method === 'VKWebAppStorageGet') return { keys: [{ key: 'k', value: 'v' }] }
      if (method === 'VKWebAppGetPhoneNumber') return { phone_number: '+7111', sign: 's' }
      return { result: true }
    })
  })

  const query = '?vk_app_id=1&vk_user_id=7&vk_platform=mobile_iphone&vk_language=ru&sign=abc'

  it('initialises VK, maps launch params and exposes account storage', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query, hash: '#promo' }) })
    const launch = await bridge.connect()
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppInit')
    expect(launch).toMatchObject({
      platform: 'vk',
      os: 'ios',
      locale: 'ru',
      startParam: 'promo',
      user: { id: '7', firstName: 'Ivan' },
      signedPayload: { kind: 'vk-launch-params', raw: query.slice(1) },
    })
    expect(bridge.require('storage').scope).toBe('account')
    await expect(bridge.require('storage').get('k')).resolves.toBe('v')
    await expect(bridge.require('phone').request()).resolves.toEqual({ phone: '+7111', proof: { sign: 's' } })
    expect(bridge.supports('backButton')).toBe(false)
  })

  it('gives OK no storage or phone, and haptics on iOS only', async () => {
    const ios = createBridge({ env: fakeEnv({ search: `${query}&vk_client=ok` }) })
    await ios.connect()
    expect(ios.platform).toBe('ok')
    expect(ios.supports('storage')).toBe(false)
    expect(ios.supports('phone')).toBe(false)
    expect(ios.supports('haptics')).toBe(true)

    const android = createBridge({
      env: fakeEnv({ search: query.replace('mobile_iphone', 'mobile_android') + '&vk_client=ok' }),
    })
    await android.connect()
    expect(android.supports('haptics')).toBe(false)
  })

  it('maps haptic styles that VK lacks', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    bridge.require('haptics').impact('rigid')
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppTapticImpactOccurred', { style: 'heavy' })
  })
})
