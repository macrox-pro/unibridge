import { describe, expect, it, vi } from 'vitest'

import { createBridge } from '../bridge'
import { createControls } from '../controls/create-controls'
import { fakeEnv } from '../test-utils'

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
      viewportHeight: 700,
      viewportStableHeight: 700,
      isExpanded: false,
      isFullscreen: false,
      themeParams: {
        bg_color: '#17212b',
        text_color: '#f5f5f5',
        button_color: '#2481cc',
        button_text_color: '#ffffff',
        hint_color: '#708499',
        link_color: '#6ab3f3',
        secondary_bg_color: '#232e3c',
        header_bg_color: '#17212b',
        accent_text_color: '#6ab3f3',
        section_bg_color: '#17212b',
        section_header_text_color: '#6ab3f3',
        subtitle_text_color: '#708499',
        destructive_text_color: '#ec3942',
        section_separator_color: '#0f1620',
        bottom_bar_bg_color: '#17212b',
      } as Record<string, string>,
      safeAreaInset: { top: 44, right: 0, bottom: 34, left: 0 },
      contentSafeAreaInset: { top: 48, right: 0, bottom: 0, left: 0 },
      isVersionAtLeast: (required: string) => Number.parseFloat(version) >= Number.parseFloat(required),
      ready: vi.fn(),
      close: vi.fn(),
      requestFullscreen: vi.fn(),
      exitFullscreen: vi.fn(),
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
      MainButton: {
        text: '',
        color: '#2481cc',
        textColor: '#ffffff',
        isVisible: false,
        isActive: true,
        isProgressVisible: false,
        setText: vi.fn(),
        setParams: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        enable: vi.fn(),
        disable: vi.fn(),
        showProgress: vi.fn(),
        hideProgress: vi.fn(),
        onClick: vi.fn(),
        offClick: vi.fn(),
      },
      SecondaryButton: {
        text: '',
        color: '#2481cc',
        textColor: '#ffffff',
        isVisible: false,
        isActive: true,
        isProgressVisible: false,
        position: 'left' as const,
        setText: vi.fn(),
        setParams: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        enable: vi.fn(),
        disable: vi.fn(),
        showProgress: vi.fn(),
        hideProgress: vi.fn(),
        onClick: vi.fn(),
        offClick: vi.fn(),
      },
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
    const env = fakeEnv({ hash, globals: { Telegram: { WebApp }, innerWidth: 390, innerHeight: 844 } })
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
    expect(bridge.require('theme').colors()).toMatchObject({
      background: '#17212b',
      text: '#f5f5f5',
      button: '#2481cc',
    })
    expect(bridge.require('storage').limits.maxTotalBytes).toBe(5_242_880)
  })

  it('maps fullscreen request, exit and asynchronous failure events', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    const handlers = new Map<string, Set<(...args: unknown[]) => void>>()
    WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const listeners = handlers.get(event) ?? new Set()
      listeners.add(handler)
      handlers.set(event, listeners)
    })
    WebApp.offEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      handlers.get(event)?.delete(handler)
    })
    const emit = (event: string, ...args: unknown[]) => {
      for (const handler of handlers.get(event) ?? []) handler(...args)
    }

    const bridge = createBridge({ env })
    await bridge.connect()
    const fullscreen = bridge.require('fullscreen')
    expect(fullscreen.get()).toEqual({ fullscreen: false, scope: 'host-shell' })

    const entering = fullscreen.request?.()
    expect(WebApp.requestFullscreen).toHaveBeenCalledOnce()
    WebApp.isFullscreen = true
    emit('fullscreenChanged')
    await expect(entering).resolves.toBeUndefined()
    expect(fullscreen.get()).toEqual({ fullscreen: true, scope: 'host-shell' })

    const exiting = fullscreen.exit?.()
    expect(WebApp.exitFullscreen).toHaveBeenCalledOnce()
    WebApp.isFullscreen = false
    emit('fullscreenChanged')
    await expect(exiting).resolves.toBeUndefined()

    const rejected = fullscreen.request?.()
    emit('fullscreenFailed', { error: 'UNSUPPORTED' })
    await expect(rejected).rejects.toMatchObject({ code: 'unsupported_feature' })

    WebApp.isFullscreen = true
    emit('fullscreenChanged')
    const rejectedExit = fullscreen.exit?.()
    emit('fullscreenFailed', { error: 'UNKNOWN' })
    await expect(rejectedExit).rejects.toMatchObject({ code: 'request_failed' })

    WebApp.isFullscreen = false
    emit('fullscreenChanged')
    const interrupted = fullscreen.request?.()
    bridge.dispose()
    await expect(interrupted).rejects.toMatchObject({ code: 'not_connected' })

    expect(handlers.get('fullscreenChanged')?.size).toBe(0)
    expect(handlers.get('fullscreenFailed')?.size).toBe(0)
  })

  it('times out a fullscreen transition the host never confirms', async () => {
    vi.useFakeTimers()
    try {
      const { env, WebApp } = telegramEnv('8.0')
      const handlers = new Map<string, Set<(...args: unknown[]) => void>>()
      WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
        const listeners = handlers.get(event) ?? new Set()
        listeners.add(handler)
        handlers.set(event, listeners)
      })
      WebApp.offEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
        handlers.get(event)?.delete(handler)
      })
      const emit = (event: string) => {
        for (const handler of handlers.get(event) ?? []) handler()
      }

      const bridge = createBridge({ env })
      await bridge.connect()
      const fullscreen = bridge.require('fullscreen')
      // Only the persistent state listener is attached while idle.
      expect(handlers.get('fullscreenChanged')?.size).toBe(1)

      const stalled = fullscreen.request?.()
      const rejected = expect(stalled).rejects.toMatchObject({ code: 'request_failed' })
      await vi.advanceTimersByTimeAsync(9_999)
      await expect(fullscreen.exit?.()).rejects.toMatchObject({ code: 'request_failed' })

      await vi.advanceTimersByTimeAsync(1)
      await rejected
      expect(fullscreen.get()).toEqual({ fullscreen: false, scope: 'host-shell' })
      expect(handlers.get('fullscreenChanged')?.size).toBe(1)
      expect(handlers.get('fullscreenFailed')?.size).toBe(0)

      // The timed-out transition no longer blocks later commands.
      const retry = fullscreen.request?.()
      expect(WebApp.requestFullscreen).toHaveBeenCalledTimes(2)
      WebApp.isFullscreen = true
      emit('fullscreenChanged')
      await expect(retry).resolves.toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('honors timeouts.fullscreenTransitionMs', async () => {
    vi.useFakeTimers()
    try {
      const { env, WebApp } = telegramEnv('8.0')
      WebApp.isFullscreen = true
      const bridge = createBridge({ env, timeouts: { fullscreenTransitionMs: 2_000 } })
      await bridge.connect()
      const fullscreen = bridge.require('fullscreen')
      expect(fullscreen.get()).toEqual({ fullscreen: true, scope: 'host-shell' })

      const exiting = fullscreen.exit?.()
      expect(WebApp.exitFullscreen).toHaveBeenCalledOnce()
      const rejected = expect(exiting).rejects.toMatchObject({ code: 'request_failed' })
      await vi.advanceTimersByTimeAsync(1_999)
      expect(WebApp.offEvent).not.toHaveBeenCalledWith('fullscreenFailed', expect.anything())
      await vi.advanceTimersByTimeAsync(1)
      await rejected
      expect(WebApp.offEvent).toHaveBeenCalledWith('fullscreenFailed', expect.anything())
    } finally {
      vi.useRealTimers()
    }
  })

  it('maps themeParams into colors() and rebuilds on themeChanged', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    const handlers = new Map<string, Array<(...args: unknown[]) => void>>()
    WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const list = handlers.get(event) ?? []
      list.push(handler)
      handlers.set(event, list)
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    const theme = bridge.require('theme')
    const first = theme.colors()
    expect(first?.background).toBe('#17212b')
    expect(theme.colors()).toBe(first)

    const seen: string[] = []
    const off = theme.subscribe((scheme) => {
      seen.push(scheme)
    })
    expect(handlers.get('themeChanged')?.length).toBeGreaterThan(0)

    WebApp.themeParams = { bg_color: '#000000', text_color: '#ffffff' }
    for (const handler of handlers.get('themeChanged') ?? []) handler()
    const second = theme.colors()
    expect(second).toEqual({ background: '#000000', text: '#ffffff' })
    expect(second).not.toBe(first)
    expect(seen).toEqual(['dark'])
    off()
  })

  it('dispose removes the themeChanged listener and stops theme notifications', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    const handlers = new Map<string, Array<(...args: unknown[]) => void>>()
    WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const list = handlers.get(event) ?? []
      list.push(handler)
      handlers.set(event, list)
    })
    WebApp.offEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const list = handlers.get(event)
      if (!list) return
      const index = list.indexOf(handler)
      if (index >= 0) list.splice(index, 1)
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    const seen: string[] = []
    const off = bridge.require('theme').subscribe((scheme) => {
      seen.push(scheme)
    })
    expect((handlers.get('themeChanged') ?? []).length).toBe(1)

    WebApp.themeParams = { bg_color: '#000000', text_color: '#ffffff' }
    for (const handler of handlers.get('themeChanged') ?? []) handler()
    expect(seen).toEqual(['dark'])

    bridge.dispose()
    expect((handlers.get('themeChanged') ?? []).length).toBe(0)
    WebApp.themeParams = { bg_color: '#111111', text_color: '#eeeeee' }
    for (const handler of handlers.get('themeChanged') ?? []) handler()
    expect(seen).toEqual(['dark'])
    off()
  })

  it('exposes storage, cloudStorage and secureStorage on Telegram 9.1', async () => {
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

  it('exposes safeArea on Bot API >= 8.0 with both layers and both events', async () => {
    const { env, WebApp } = telegramEnv('8.0')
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
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('safeArea')).toBe(true)
    expect(bridge.require('safeArea').get()).toEqual({
      device: { top: 44, right: 0, bottom: 34, left: 0 },
      content: { top: 48, right: 0, bottom: 0, left: 0 },
    })

    const seen: unknown[] = []
    const off = bridge.require('safeArea').subscribe((value) => seen.push(value))
    WebApp.safeAreaInset = { top: 50, right: 0, bottom: 34, left: 0 }
    for (const handler of handlers.get('safeAreaChanged') ?? []) handler()
    WebApp.contentSafeAreaInset = { top: 60, right: 0, bottom: 0, left: 0 }
    for (const handler of handlers.get('contentSafeAreaChanged') ?? []) handler()
    expect(seen).toEqual([
      {
        device: { top: 50, right: 0, bottom: 34, left: 0 },
        content: { top: 48, right: 0, bottom: 0, left: 0 },
      },
      {
        device: { top: 50, right: 0, bottom: 34, left: 0 },
        content: { top: 60, right: 0, bottom: 0, left: 0 },
      },
    ])
    off()

    const old = createBridge({ env: telegramEnv('7.10').env })
    await old.connect()
    expect(old.supports('safeArea')).toBe(false)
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

  it('maps Telegram location errors, omits null accuracy, and recovers from sync init throws', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    WebApp.LocationManager.init.mockImplementationOnce(() => {
      throw new Error('bridge busy')
    })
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

    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'request_failed' })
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
    expect(bridge.require('cloudStorage').limits.emptyValueIsAbsent).toBe(true)
    await expect(bridge.require('cloudStorage').set('bad.key', 'x')).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    expect(WebApp.CloudStorage.setItem).not.toHaveBeenCalled()

    const old = createBridge({ env: telegramEnv('6.8').env })
    await old.connect()
    expect(old.supports('cloudStorage')).toBe(false)
  })

  it('reads a missing CloudStorage key as null (host returns empty string)', async () => {
    const { env, WebApp } = telegramEnv('6.9')
    WebApp.CloudStorage.getItem.mockImplementation(
      (_key: string, callback: (error: string | null, value: string | null) => void) => {
        callback(null, '')
      },
    )
    const bridge = createBridge({ env })
    await bridge.connect()
    await expect(bridge.require('cloudStorage').get('missing')).resolves.toBeNull()
    expect(WebApp.CloudStorage.getItem).toHaveBeenCalledWith('missing', expect.any(Function))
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

  it('attaches MainButton and SecondaryButton drivers for createControls native mode', async () => {
    const { env, WebApp } = telegramEnv('7.10')
    const bridge = createBridge({ env })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.mainButton.getSnapshot().mode).toBe('native')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('native')
    expect(controls.backButton.getSnapshot().mode).toBe('native')
    expect(controls.dialog.getSnapshot().mode).toBe('native')

    const onClick = vi.fn()
    const handle = controls.mainButton.acquire({
      text: 'Pay',
      color: '#ff0000',
      textColor: '#00ff00',
      onClick,
    })
    expect(WebApp.MainButton.setParams).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'Pay',
        color: '#ff0000',
        text_color: '#00ff00',
        is_visible: true,
      }),
    )
    expect(WebApp.MainButton.show).toHaveBeenCalled()

    handle.update({ text: 'Pay', loading: true, onClick })
    expect(WebApp.MainButton.showProgress).toHaveBeenCalled()

    handle.update({ text: 'Pay', onClick })
    expect(WebApp.MainButton.hideProgress).toHaveBeenCalled()
    // Clearing colors restores Telegram theme defaults captured at connect.
    expect(WebApp.MainButton.setParams).toHaveBeenCalledWith(
      expect.objectContaining({ color: '#2481cc', text_color: '#ffffff' }),
    )

    const clickHandler = WebApp.MainButton.onClick.mock.calls[0]?.[0] as (() => void) | undefined
    clickHandler?.()
    expect(onClick).toHaveBeenCalledTimes(1)

    const secondary = controls.secondaryButton.acquire({
      text: 'Cancel',
      position: 'right',
      onClick: () => {},
    })
    expect(WebApp.SecondaryButton.setParams).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Cancel', position: 'right', is_visible: true }),
    )
    secondary.release()
    handle.release()
    controls.dispose()
    bridge.dispose()
  })

  it('keeps secondaryButton in fallback below Bot API 7.10', async () => {
    const { env, WebApp } = telegramEnv('6.9')
    // SecondaryButton API is absent on older clients even when the mock object exists.
    delete (WebApp as { SecondaryButton?: unknown }).SecondaryButton
    const bridge = createBridge({ env })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.mainButton.getSnapshot().mode).toBe('native')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('exposes viewportHeight as height and notifies on intermediate and stable viewportChanged events', async () => {
    const { env, WebApp } = telegramEnv('9.1')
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
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(true)
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toEqual({ width: 390, height: 700 })
    const native = bridge.nativeOf('telegram') as {
      viewportStableHeight: number
      isExpanded: boolean
    }
    expect(native.viewportStableHeight).toBe(700)
    expect(native.isExpanded).toBe(false)

    const seen: unknown[] = []
    const off = viewport.subscribe((value) => seen.push(value))
    expect(handlers.get('viewportChanged')?.length).toBe(1)
    const listener = handlers.get('viewportChanged')?.[0]

    WebApp.viewportHeight = 620
    for (const handler of handlers.get('viewportChanged') ?? []) handler({ isStateStable: false })
    expect(viewport.get()).toEqual({ width: 390, height: 620 })

    WebApp.viewportHeight = 600
    for (const handler of handlers.get('viewportChanged') ?? []) handler({ isStateStable: true })
    expect(viewport.get()).toEqual({ width: 390, height: 600 })
    expect(seen).toEqual([
      { width: 390, height: 620 },
      { width: 390, height: 600 },
    ])

    for (const handler of handlers.get('viewportChanged') ?? []) handler({ isStateStable: true })
    expect(seen).toHaveLength(2)

    off()
    WebApp.viewportHeight = 580
    for (const handler of handlers.get('viewportChanged') ?? []) handler({ isStateStable: true })
    expect(seen).toHaveLength(2)
    expect(viewport.get()).toEqual({ width: 390, height: 580 })

    bridge.dispose()
    expect(listener).toBeDefined()
    expect(WebApp.offEvent).toHaveBeenCalledWith('viewportChanged', listener)
    expect(handlers.get('viewportChanged')).toEqual([])
  })

  it('falls back to browser height for invalid viewportHeight values', async () => {
    for (const invalid of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      const { env, WebApp } = telegramEnv('9.1')
      WebApp.viewportHeight = invalid
      const bridge = createBridge({ env })
      await bridge.connect()
      expect(bridge.require('viewport').get()).toEqual({ width: 390, height: 844 })
      bridge.dispose()
    }
  })

  it('returns undefined when neither host nor browser viewport dimensions are usable', async () => {
    const { env, WebApp } = telegramEnv('9.1')
    WebApp.viewportHeight = Number.NaN
    const win = env.window as unknown as { innerWidth?: number; innerHeight?: number }
    win.innerWidth = 0
    win.innerHeight = 0
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(true)
    expect(bridge.require('viewport').get()).toBeUndefined()
    bridge.dispose()
  })

  it('handles missing Telegram viewport fields and listener APIs without failing connect', async () => {
    const missingFields = telegramEnv('9.1')
    delete (missingFields.WebApp as { viewportHeight?: unknown }).viewportHeight
    const fieldsBridge = createBridge({ env: missingFields.env })
    await fieldsBridge.connect()
    expect(fieldsBridge.supports('viewport')).toBe(true)
    // Listener API is still available, so the feature can resolve browser fallback data.
    expect(fieldsBridge.require('viewport').get()).toEqual({ width: 390, height: 844 })
    fieldsBridge.dispose()

    const noListeners = telegramEnv('9.1')
    delete (noListeners.WebApp as { viewportHeight?: unknown }).viewportHeight
    ;(noListeners.WebApp as { onEvent?: unknown }).onEvent = undefined
    ;(noListeners.WebApp as { offEvent?: unknown }).offEvent = undefined
    const bridge = createBridge({ env: noListeners.env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(false)
    expect(bridge.feature('viewport')).toBeUndefined()
    bridge.dispose()
  })

  it('ignores the default isFullscreen false below Bot API 8.0 and uses browser fallback', async () => {
    const { env, WebApp } = telegramEnv('7.10')
    ;(WebApp as { isFullscreen?: boolean }).isFullscreen = false
    const handlers = new Map<string, Array<(...args: unknown[]) => void>>()
    WebApp.onEvent.mockImplementation((event: string, handler: (...args: unknown[]) => void) => {
      const list = handlers.get(event) ?? []
      list.push(handler)
      handlers.set(event, list)
    })
    const documentElement = { nodeName: 'HTML' }
    const doc = {
      documentElement,
      fullscreenEnabled: true,
      fullscreenElement: documentElement,
      addEventListener() {},
      removeEventListener() {},
    }
    ;(env.window as unknown as { document?: unknown }).document = doc
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(handlers.get('fullscreenChanged')).toBeUndefined()
    expect(bridge.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
    bridge.dispose()
  })

  it('exposes host-shell fullscreen on Bot API >= 8.0 with runtime validation, events and cleanup', async () => {
    const { env, WebApp } = telegramEnv('8.0')
    const web = WebApp as { isFullscreen?: unknown }
    web.isFullscreen = false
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
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('fullscreen')).toBe(true)
    const feature = bridge.require('fullscreen')
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    expect(handlers.get('fullscreenChanged')?.length).toBe(1)
    const seen: unknown[] = []
    feature.subscribe((value) => seen.push(value))

    web.isFullscreen = true
    for (const handler of handlers.get('fullscreenChanged') ?? []) handler()
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-shell' })
    for (const handler of handlers.get('fullscreenChanged') ?? []) handler()
    expect(seen).toEqual([{ fullscreen: true, scope: 'host-shell' }])

    web.isFullscreen = 'yes'
    for (const handler of handlers.get('fullscreenChanged') ?? []) handler()
    expect(feature.get()).toBeUndefined()
    expect(seen).toEqual([{ fullscreen: true, scope: 'host-shell' }, undefined])

    delete web.isFullscreen
    for (const handler of handlers.get('fullscreenChanged') ?? []) handler()
    expect(seen).toHaveLength(2)

    web.isFullscreen = false
    for (const handler of handlers.get('fullscreenChanged') ?? []) handler()
    expect(seen).toHaveLength(3)
    expect(seen[2]).toEqual({ fullscreen: false, scope: 'host-shell' })

    const listener = handlers.get('fullscreenChanged')?.[0]
    bridge.dispose()
    expect(handlers.get('fullscreenChanged')).toEqual([])
    expect(WebApp.offEvent).toHaveBeenCalledWith('fullscreenChanged', listener)
  })
})
