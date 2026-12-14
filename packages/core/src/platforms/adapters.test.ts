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
  function telegramEnv(
    version = '9.1',
    extra?: {
      start_param?: string
      chat_type?: string
      chat_instance?: string
      hash?: string
    },
  ) {
    const omitStart = Boolean(extra && 'start_param' in extra && extra.start_param === undefined)
    const WebApp = {
      initData: 'query_id=1&hash=abc',
      initDataUnsafe: {
        ...(omitStart ? {} : { start_param: extra?.start_param !== undefined ? extra.start_param : 'ref' }),
        ...(extra?.chat_type ? { chat_type: extra.chat_type } : {}),
        ...(extra?.chat_instance ? { chat_instance: extra.chat_instance } : {}),
        user: { id: 5, first_name: 'Ann', language_code: 'en' },
      } as {
        start_param?: string
        chat_type?: string
        chat_instance?: string
        user: { id: number; first_name: string; language_code: string }
      },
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
      showAlert: vi.fn((_m: string, cb?: () => void) => cb?.()),
      showConfirm: vi.fn((_m: string, cb?: (ok: boolean) => void) => cb?.(true)),
      showPopup: vi.fn((_p: unknown, cb?: (id: string) => void) => cb?.('ok')),
      showScanQrPopup: vi.fn(),
      closeScanQrPopup: vi.fn(),
      HapticFeedback: { impactOccurred: vi.fn(), notificationOccurred: vi.fn(), selectionChanged: vi.fn() },
      BackButton: { show: vi.fn(), hide: vi.fn(), onClick: vi.fn(), offClick: vi.fn() },
      DeviceStorage: { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() },
      CloudStorage: { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() },
      SecureStorage: { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() },
      LocationManager: {
        isInited: false,
        isLocationAvailable: true,
        isAccessRequested: false,
        isAccessGranted: false,
        init: vi.fn(function (this: { isInited: boolean }, cb?: () => void) {
          this.isInited = true
          cb?.()
          return this
        }),
        getLocation: vi.fn(function (this: object, _cb: (data: unknown) => void) {
          return this
        }),
        openSettings: vi.fn(function (this: object) {
          return this
        }),
      },
    }
    const hash = extra?.hash ?? '#tgWebAppData=x&tgWebAppPlatform=ios'
    const env = fakeEnv({ hash, globals: { Telegram: { WebApp } } })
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
    expect(bridge.require('storage').limits.maxTotalBytes).toBe(5_242_880)
  })

  it('exposes device storage limits and no cloud storage on early 9.x wait — cloud at 6.9', async () => {
    const { env } = telegramEnv('9.1')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.require('storage').limits.maxTotalBytes).toBe(5_242_880)
    expect(bridge.supports('cloudStorage')).toBe(true)
    expect(bridge.supports('secureStorage')).toBe(true)
    expect(bridge.require('secureStorage').limits.maxKeys).toBe(10)
  })

  it('hides device storage below Telegram 9.0', async () => {
    const { env } = telegramEnv('8.9')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('storage')).toBe(false)
    expect(bridge.supports('secureStorage')).toBe(false)
    expect(bridge.supports('cloudStorage')).toBe(true)
  })

  it('hides features the client version cannot provide', async () => {
    const { env } = telegramEnv('6.0')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('haptics')).toBe(false)
    expect(bridge.supports('storage')).toBe(false)
    expect(bridge.supports('cloudStorage')).toBe(false)
    expect(bridge.supports('lifecycle')).toBe(true)
    expect(bridge.supports('share')).toBe(false)
  })

  it('does not expose link/text share (shareMessage is a different API)', async () => {
    const { env } = telegramEnv('9.1')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('share')).toBe(false)
  })

  it('exposes location on Bot API >= 8.0 even when availability starts false', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    WebApp.LocationManager.isLocationAvailable = false
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('location')).toBe(true)

    const old = createBridge({ env: telegramEnv('7.10').env })
    await old.connect()
    expect(old.supports('location')).toBe(false)
  })

  it('shares one LocationManager.init across parallel get calls', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    WebApp.LocationManager.getLocation.mockImplementation((cb: (data: unknown) => void) => {
      cb({
        latitude: 55.75,
        longitude: 37.62,
        altitude: null,
        course: null,
        speed: null,
        horizontal_accuracy: 12,
        vertical_accuracy: null,
        course_accuracy: null,
        speed_accuracy: null,
      })
      return WebApp.LocationManager
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    const location = bridge.require('location')
    const [a, b] = await Promise.all([location.get(), location.get()])
    expect(a).toEqual({ lat: 55.75, lng: 37.62, accuracy: 12 })
    expect(b).toEqual({ lat: 55.75, lng: 37.62, accuracy: 12 })
    expect(WebApp.LocationManager.init).toHaveBeenCalledTimes(1)
    expect(WebApp.LocationManager.getLocation).toHaveBeenCalledTimes(2)
  })

  it('maps Telegram location errors and omits null accuracy', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    WebApp.LocationManager.getLocation.mockImplementation((cb: (data: unknown) => void) => {
      cb({
        latitude: 1,
        longitude: 2,
        altitude: null,
        course: null,
        speed: null,
        horizontal_accuracy: null,
        vertical_accuracy: null,
        course_accuracy: null,
        speed_accuracy: null,
      })
      return WebApp.LocationManager
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('location').get()).resolves.toEqual({ lat: 1, lng: 2 })

    WebApp.LocationManager.getLocation.mockImplementation((cb: (data: unknown) => void) => {
      cb(null)
      return WebApp.LocationManager
    })
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'user_declined' })

    WebApp.LocationManager.isLocationAvailable = false
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'request_failed' })
    expect(WebApp.LocationManager.getLocation).toHaveBeenCalledTimes(2)
  })

  it('forwards tryInstantView only when asked', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    const bridge = createBridge({ env })
    await bridge.connect()
    bridge.require('links').openLink('https://a.test', { telegram: { tryInstantView: true } })
    expect(WebApp.openLink).toHaveBeenCalledWith('https://a.test', { try_instant_view: true })
    WebApp.openLink.mockClear()
    bridge.require('links').openLink('https://a.test')
    expect(WebApp.openLink).toHaveBeenCalledWith('https://a.test')
    expect(WebApp.openLink.mock.calls[0]).toHaveLength(1)
  })

  it('drops tryInstantView below Telegram 6.4', async () => {
    const { env, WebApp } = telegramEnv('6.3')
    const bridge = createBridge({ env })
    await bridge.connect()
    bridge.require('links').openLink('https://a.test', { telegram: { tryInstantView: true } })
    expect(WebApp.openLink).toHaveBeenCalledWith('https://a.test')
    expect(WebApp.openLink.mock.calls[0]).toHaveLength(1)
  })

  it('exposes cloud storage at 6.9 and rejects a bad key', async () => {
    const { env, WebApp } = telegramEnv('6.9')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('cloudStorage')).toBe(true)
    await expect(bridge.require('cloudStorage').set('bad.key', 'x')).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    expect(WebApp.CloudStorage.setItem).not.toHaveBeenCalled()

    const old = createBridge({ env: telegramEnv('6.8').env })
    await old.connect()
    expect(old.supports('cloudStorage')).toBe(false)
  })

  it('exposes secure storage only at 9.0', async () => {
    const ok = createBridge({ env: telegramEnv('9.0').env })
    await ok.connect()
    expect(ok.supports('secureStorage')).toBe(true)
    expect(ok.require('secureStorage').limits.maxKeys).toBe(10)

    const no = createBridge({ env: telegramEnv('8.9').env })
    await no.connect()
    expect(no.supports('secureStorage')).toBe(false)
  })

  it('reads tgWebAppStartParam from the hash when initData has none', async () => {
    const { env } = telegramEnv('9.1', {
      start_param: undefined,
      hash: '#tgWebAppData=x&tgWebAppPlatform=ios&tgWebAppStartParam=fromhash',
    })
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch.startParam).toBe('fromhash')

    const withInit = createBridge({
      env: telegramEnv('9.1', {
        start_param: 'frominit',
        hash: '#tgWebAppData=x&tgWebAppPlatform=ios&tgWebAppStartParam=fromhash',
      }).env,
    })
    await expect(withInit.connect()).resolves.toMatchObject({ startParam: 'frominit' })
  })

  it('puts Telegram chat fields into extras.telegram', async () => {
    const { env } = telegramEnv('9.1', { chat_type: 'private', chat_instance: 'ci' })
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch.extras).toEqual({ telegram: { chatType: 'private', chatInstance: 'ci' } })
    expect(launch.extras?.vk).toBeUndefined()
    expect(launch.extras?.max).toBeUndefined()
  })

  it('omits extras.telegram when chat fields are absent', async () => {
    const { env } = telegramEnv('9.1')
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch.extras).toBeUndefined()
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

  it('confirm resolves false when the user cancels', async () => {
    const { env, WebApp } = telegramEnv()
    WebApp.showConfirm.mockImplementation((_m: string, cb?: (ok: boolean) => void) => cb?.(false))
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('dialog').confirm('Delete?')).resolves.toBe(false)
  })

  it('show maps a button and returns null for an empty id', async () => {
    const { env, WebApp } = telegramEnv()
    WebApp.showPopup.mockImplementation((_p: unknown, cb?: (id: string) => void) => cb?.(''))
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(
      bridge.require('dialog').show({
        message: 'Hi',
        buttons: [{ id: 'del', text: 'Delete', style: 'destructive' }],
      }),
    ).resolves.toBeNull()
    expect(WebApp.showPopup).toHaveBeenCalledWith(
      {
        title: undefined,
        message: 'Hi',
        buttons: [{ id: 'del', type: 'destructive', text: 'Delete' }],
      },
      expect.any(Function),
    )
    WebApp.showPopup.mockImplementation((_p: unknown, cb?: (id: string) => void) => cb?.('del'))
    await expect(
      bridge.require('dialog').show({
        message: 'Hi',
        buttons: [{ id: 'del', text: 'Delete', style: 'destructive' }],
      }),
    ).resolves.toBe('del')
  })

  it('does not call showPopup when the request is invalid', async () => {
    const { env, WebApp } = telegramEnv()
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('dialog').show({ message: '' })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    expect(WebApp.showPopup).not.toHaveBeenCalled()
  })

  it('has no dialog below Telegram 6.2', async () => {
    const { env } = telegramEnv('6.1')
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('dialog')).toBe(false)
  })

  it('Telegram scan resolves the text and closes the popup', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    WebApp.showScanQrPopup.mockImplementation((_p: unknown, cb?: (text: string) => boolean | void) => {
      expect(cb?.('abc')).toBe(true)
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('qr').scan({ hint: 'Ticket' })).resolves.toBe('abc')
    expect(WebApp.showScanQrPopup).toHaveBeenCalledWith({ text: 'Ticket' }, expect.any(Function))
  })

  it('Telegram scan rejects a hint longer than 64 characters', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('qr').scan({ hint: 'x'.repeat(65) })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    expect(WebApp.showScanQrPopup).not.toHaveBeenCalled()
  })

  it('Telegram scan rejects user_declined when the popup closes', async () => {
    const { env, WebApp } = telegramEnv('7.7')
    const handlers = new Map<string, Array<(...args: unknown[]) => void>>()
    WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const list = handlers.get(event) ?? []
      list.push(handler)
      handlers.set(event, list)
    })
    WebApp.offEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      handlers.set(
        event,
        (handlers.get(event) ?? []).filter((item) => item !== handler),
      )
    })
    WebApp.showScanQrPopup.mockImplementation(() => {
      for (const handler of handlers.get('scanQrPopupClosed') ?? []) handler()
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('qr').scan()).rejects.toMatchObject({ code: 'user_declined' })
  })
})

describe('MAX adapter', () => {
  function maxEnv(platform: string, extra?: { chat_type?: string; chat_instance?: string }) {
    const WebApp = {
      initData: 'query_id=1&hash=abc',
      initDataUnsafe: {
        start_param: 'go',
        ...(extra?.chat_type ? { chat_type: extra.chat_type } : {}),
        ...(extra?.chat_instance ? { chat_instance: extra.chat_instance } : {}),
        user: { id: 9, first_name: 'Bob' },
      },
      platform,
      version: '26.1',
      ready: vi.fn(),
      close: vi.fn(),
      openLink: vi.fn(),
      enableClosingConfirmation: vi.fn(),
      disableClosingConfirmation: vi.fn(),
      requestContact: vi.fn(async () => ({ phone: '+7000', hash: 'h', auth_date: 5 })),
      openCodeReader: vi.fn(async () => ({ value: 'qr' })),
      shareContent: vi.fn(async (): Promise<{ status: 'shared' | 'cancelled' }> => ({ status: 'shared' })),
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
      SecureStorage: {
        setItem: vi.fn(async () => {}),
        getItem: vi.fn(async () => ({ value: 's' })),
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

  it('offers haptics, storage and share on mobile clients only', async () => {
    const mobile = createBridge({ env: maxEnv('android').env })
    await mobile.connect()
    expect(mobile.supports('haptics')).toBe(true)
    expect(mobile.supports('secureStorage')).toBe(true)
    expect(mobile.supports('share')).toBe(true)
    expect(mobile.supports('location')).toBe(false)
    expect(mobile.require('secureStorage').limits.maxKeys).toBe(10)
    await expect(mobile.require('secureStorage').get('k')).resolves.toBe('s')

    const desktop = createBridge({ env: maxEnv('desktop').env })
    await desktop.connect()
    expect(desktop.supports('haptics')).toBe(false)
    expect(desktop.supports('storage')).toBe(false)
    expect(desktop.supports('secureStorage')).toBe(false)
    expect(desktop.supports('share')).toBe(false)
    expect(desktop.supports('location')).toBe(false)
  })

  it('shares through shareContent and maps cancelled to user_declined', async () => {
    const { env, WebApp } = maxEnv('ios')
    const bridge = createBridge({ env })
    await bridge.connect()
    await bridge.require('share').share({ link: 'https://example.com', text: 'hi' })
    expect(WebApp.shareContent).toHaveBeenCalledWith({ link: 'https://example.com', text: 'hi' })
    await expect(bridge.require('share').share({})).rejects.toMatchObject({ code: 'invalid_argument' })

    WebApp.shareContent.mockResolvedValueOnce({ status: 'cancelled' as const })
    await expect(bridge.require('share').share({ text: 'x' })).rejects.toMatchObject({ code: 'user_declined' })
  })

  it('passes disableVibrationFallback through on mobile', async () => {
    const { env, WebApp } = maxEnv('ios')
    const bridge = createBridge({ env })
    await bridge.connect()
    const haptics = bridge.require('haptics')
    haptics.impact('light', { max: { disableVibrationFallback: true } })
    expect(WebApp.HapticFeedback.impactOccurred).toHaveBeenCalledWith('light', true)
    haptics.impact('light')
    expect(WebApp.HapticFeedback.impactOccurred).toHaveBeenCalledWith('light', false)
    haptics.notification('success', { max: { disableVibrationFallback: true } })
    expect(WebApp.HapticFeedback.notificationOccurred).toHaveBeenCalledWith('success', true)
    haptics.selection({ max: { disableVibrationFallback: true } })
    expect(WebApp.HapticFeedback.selectionChanged).toHaveBeenCalledWith(true)
  })

  it('puts MAX chat fields into extras.max', async () => {
    const { env } = maxEnv('ios', { chat_type: 'group', chat_instance: 'm1' })
    const bridge = createBridge({ env })
    const launch = await bridge.connect()
    expect(launch.extras).toEqual({ max: { chatType: 'group', chatInstance: 'm1' } })
    expect(launch.extras?.telegram).toBeUndefined()
  })

  it('MAX and VK do not expose dialog', async () => {
    const max = createBridge({ env: maxEnv('ios').env })
    await max.connect()
    expect(max.supports('dialog')).toBe(false)
  })

  it('MAX scan passes fileSelect and reads value', async () => {
    const { env, WebApp } = maxEnv('ios')
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('qr').scan()).resolves.toBe('qr')
    expect(WebApp.openCodeReader).toHaveBeenCalledWith(true)
    WebApp.openCodeReader.mockClear()
    await expect(bridge.require('qr').scan({ max: { fileSelect: false } })).resolves.toBe('qr')
    expect(WebApp.openCodeReader).toHaveBeenCalledWith(false)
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
      if (method === 'VKWebAppOpenCodeReader') return { code_data: 'vk-qr' }
      if (method === 'VKWebAppGetGeodata') return { available: 1, lat: 55.75, long: 37.62, accuracy: 15 }
      return { result: true }
    })
  })

  const query = '?vk_app_id=1&vk_user_id=7&vk_platform=mobile_iphone&vk_language=ru&sign=abc&vk_ref=feat'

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
      extras: { vk: { client: 'vk', ref: 'feat', appId: '1', platform: 'mobile_iphone' } },
    })
    expect(bridge.supports('storage')).toBe(false)
    expect(bridge.supports('cloudStorage')).toBe(true)
    await expect(bridge.require('cloudStorage').get('k')).resolves.toBe('v')
    await expect(bridge.require('phone').request()).resolves.toEqual({ phone: '+7111', proof: { sign: 's' } })
    expect(bridge.supports('backButton')).toBe(false)
  })

  it('exposes cloud storage and reads an empty value as null', async () => {
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppStorageGet') return { keys: [{ key: 'k', value: '' }] }
      return { result: true }
    })
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(bridge.supports('storage')).toBe(false)
    expect(bridge.supports('cloudStorage')).toBe(true)
    await expect(bridge.require('cloudStorage').get('k')).resolves.toBeNull()
  })

  it('keeps an OK host on the vk platform without storage or phone, and haptics on iOS only', async () => {
    const ios = createBridge({ env: fakeEnv({ search: `${query}&vk_client=ok` }) })
    await ios.connect()
    expect(ios.platform).toBe('vk')
    expect(ios.supports('storage')).toBe(false)
    expect(ios.supports('cloudStorage')).toBe(false)
    expect(ios.supports('phone')).toBe(false)
    expect(ios.supports('share')).toBe(true)
    expect(ios.supports('location')).toBe(false)
    expect(ios.supports('haptics')).toBe(true)
    expect(ios.launch.extras).toEqual({
      vk: { client: 'ok', ref: 'feat', appId: '1', platform: 'mobile_iphone' },
    })

    const android = createBridge({
      env: fakeEnv({ search: query.replace('mobile_iphone', 'mobile_android') + '&vk_client=ok' }),
    })
    await android.connect()
    expect(android.supports('haptics')).toBe(false)
  })

  it('shares through VKWebAppShare with defined fields only', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(bridge.supports('share')).toBe(true)
    await bridge.require('share').share({ link: 'https://example.com', text: 'hi' }, { vk: { userId: 42 } })
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppShare', {
      link: 'https://example.com',
      text: 'hi',
      user_id: 42,
    })
    await expect(bridge.require('share').share({})).rejects.toMatchObject({ code: 'invalid_argument' })

    sdk.send.mockRejectedValueOnce({
      error_type: 'client_error',
      error_data: { error_reason: 'User denied' },
    })
    await expect(bridge.require('share').share({ link: 'https://example.com' })).rejects.toMatchObject({
      code: 'user_declined',
    })
  })

  it('maps haptic styles that VK lacks', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    bridge.require('haptics').impact('rigid')
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppTapticImpactOccurred', { style: 'heavy' })
  })

  it('nativeOf throws platform_unavailable for a different platform', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(() => bridge.nativeOf('telegram')).toThrow(expect.objectContaining({ code: 'platform_unavailable' }))
  })

  it('MAX and VK do not expose dialog', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(bridge.supports('dialog')).toBe(false)
  })

  it('VK scan uses OpenCodeReader', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    await expect(bridge.require('qr').scan()).resolves.toBe('vk-qr')
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppOpenCodeReader')
    expect(sdk.send).not.toHaveBeenCalledWith('VKWebAppOpenQR')

    sdk.supports.mockImplementation(((method: string) => method !== 'VKWebAppOpenCodeReader') as typeof sdk.supports)
    const no = createBridge({ env: fakeEnv({ search: query }) })
    await no.connect()
    expect(no.supports('qr')).toBe(false)
  })

  it('reads VK geodata and maps unavailable and declined errors', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(bridge.supports('location')).toBe(true)
    await expect(bridge.require('location').get()).resolves.toEqual({ lat: 55.75, lng: 37.62, accuracy: 15 })
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppGetGeodata')

    sdk.send.mockResolvedValueOnce({ available: 0 })
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'request_failed' })

    sdk.send.mockRejectedValueOnce({
      error_type: 'client_error',
      error_data: { error_reason: 'User denied' },
    })
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'user_declined' })

    sdk.supports.mockImplementation(((method: string) => method !== 'VKWebAppGetGeodata') as typeof sdk.supports)
    const no = createBridge({ env: fakeEnv({ search: query }) })
    await no.connect()
    expect(no.supports('location')).toBe(false)
  })
})
