import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createBridge } from '../bridge'
import { fakeEnv } from '../test-utils'

const sdk = vi.hoisted(() => ({
  send: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
  supports: vi.fn(() => true),
}))
vi.mock('@vkontakte/vk-bridge', () => ({ default: sdk }))

describe('VK and OK adapter', () => {
  beforeEach(() => {
    sdk.send.mockReset()
    sdk.subscribe.mockReset()
    sdk.unsubscribe.mockReset()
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

  it('exposes theme without host colors', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(bridge.require('theme').colorScheme()).toMatch(/light|dark/)
    expect(bridge.require('theme').colors()).toBeUndefined()
  })

  it('startParam is read from the environment snapshot', async () => {
    const env = fakeEnv({ search: query, hash: '#promo' })
    const bridge = createBridge({ env })
    const win = env.window as unknown as { location: { hash: string } }
    win.location.hash = '#changed-after-create'
    const launch = await bridge.connect()
    expect(launch.startParam).toBe('promo')
  })

  it('unsubscribes theme, safeArea, viewport and fullscreen listeners when disposed', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(sdk.subscribe).toHaveBeenCalledTimes(4)
    const listeners = sdk.subscribe.mock.calls.map((call) => call[0])
    bridge.dispose()
    expect(sdk.unsubscribe).toHaveBeenCalledTimes(4)
    for (const listener of listeners) expect(sdk.unsubscribe).toHaveBeenCalledWith(listener)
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

  it('does not expose dialog', async () => {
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

  it('exposes safeArea on iOS only and publishes clamped insets from both events', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    // Other tests cover viewport; safeArea assertions below read listeners by event type.
    await bridge.connect()
    expect(bridge.supports('safeArea')).toBe(true)
    expect(bridge.require('safeArea').get()).toBeUndefined()

    const listeners = sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
    const seen: unknown[] = []
    const off = bridge.require('safeArea').subscribe((value) => seen.push(value))

    for (const listener of listeners) {
      listener({
        detail: {
          type: 'VKWebAppUpdateConfig',
          data: { insets: { top: 47, right: 0, bottom: 34, left: 0 } },
        },
      })
    }
    expect(bridge.require('safeArea').get()).toEqual({
      device: { top: 47, right: 0, bottom: 34, left: 0 },
      content: { top: 0, right: 0, bottom: 0, left: 0 },
    })

    for (const listener of listeners) {
      listener({
        detail: {
          type: 'VKWebAppUpdateInsets',
          data: { insets: { top: 47, right: 0, bottom: 291, left: 0 } },
        },
      })
    }
    expect(bridge.require('safeArea').get()).toEqual({
      device: { top: 47, right: 0, bottom: 0, left: 0 },
      content: { top: 0, right: 0, bottom: 0, left: 0 },
    })
    expect(seen).toHaveLength(2)
    off()

    const android = createBridge({
      env: fakeEnv({ search: query.replace('mobile_iphone', 'mobile_android') }),
    })
    await android.connect()
    expect(android.supports('safeArea')).toBe(false)

    const ok = createBridge({ env: fakeEnv({ search: `${query}&vk_client=ok` }) })
    await ok.connect()
    expect(ok.supports('safeArea')).toBe(true)
    expect(ok.require('safeArea').get()).toBeUndefined()
  })

  it('applies viewport dimensions from VKWebAppGetConfig and VKWebAppUpdateConfig', async () => {
    let resolveConfig!: (value: unknown) => void
    const pendingConfig = new Promise((resolve) => {
      resolveConfig = resolve
    })
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return pendingConfig
      return { result: true }
    })
    const env = fakeEnv({ search: query, globals: { innerWidth: 390, innerHeight: 844 } })
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppGetConfig')
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toEqual({ width: 390, height: 844 })
    const seen: unknown[] = []
    const off = viewport.subscribe((value) => seen.push(value))

    resolveConfig({ viewport_width: 400, viewport_height: 700 })
    await Promise.resolve()
    await Promise.resolve()
    expect(viewport.get()).toEqual({ width: 400, height: 700 })
    expect(seen).toEqual([{ width: 400, height: 700 }])

    const listeners = sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
    const emit = (data: unknown) => {
      for (const listener of listeners) {
        listener({ detail: { type: 'VKWebAppUpdateConfig', data } })
      }
    }
    emit({ appearance: 'dark' })
    expect(viewport.get()).toEqual({ width: 400, height: 700 })
    emit({ viewport_width: 420 })
    expect(viewport.get()).toEqual({ width: 420, height: 700 })
    emit({ viewport_width: 0, viewport_height: -5 })
    expect(viewport.get()).toEqual({ width: 420, height: 700 })
    emit({ viewport_width: '500' })
    expect(viewport.get()).toEqual({ width: 420, height: 700 })
    emit({ viewport_height: 650 })
    expect(viewport.get()).toEqual({ width: 420, height: 650 })
    expect(seen).toEqual([
      { width: 400, height: 700 },
      { width: 420, height: 700 },
      { width: 420, height: 650 },
    ])
    off()
    bridge.dispose()
  })

  it('falls back per axis to browser dimensions on native/OK contexts and when config is unavailable', async () => {
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return { app_id: '1', appearance: 'light' }
      return { result: true }
    })
    const env = fakeEnv({
      search: `${query}&vk_client=ok`,
      globals: { innerWidth: 390, innerHeight: 844 },
    })
    const bridge = createBridge({ env })
    await bridge.connect()
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toEqual({ width: 390, height: 844 })

    const listeners = sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
    for (const listener of listeners) {
      listener({ detail: { type: 'VKWebAppUpdateConfig', data: { viewport_width: 410 } } })
    }
    expect(viewport.get()).toEqual({ width: 410, height: 844 })
    bridge.dispose()

    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') throw new Error('config failed')
      return { result: true }
    })
    const rejected = createBridge({
      env: fakeEnv({ search: query, globals: { innerWidth: 390, innerHeight: 844 } }),
    })
    await rejected.connect()
    await Promise.resolve()
    await Promise.resolve()
    expect(rejected.supports('viewport')).toBe(true)
    expect(rejected.require('viewport').get()).toEqual({ width: 390, height: 844 })
    rejected.dispose()
  })

  it('does not let a late VKWebAppGetConfig response overwrite a newer UpdateConfig event', async () => {
    let resolveConfig!: (value: unknown) => void
    const pendingConfig = new Promise((resolve) => {
      resolveConfig = resolve
    })
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return pendingConfig
      return { result: true }
    })
    const bridge = createBridge({
      env: fakeEnv({ search: query, globals: { innerWidth: 390, innerHeight: 844 } }),
    })
    await bridge.connect()
    const viewport = bridge.require('viewport')
    const listeners = sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
    for (const listener of listeners) {
      listener({
        detail: {
          type: 'VKWebAppUpdateConfig',
          data: { viewport_width: 500, viewport_height: 800 },
        },
      })
    }
    expect(viewport.get()).toEqual({ width: 500, height: 800 })
    resolveConfig({ viewport_width: 300, viewport_height: 600 })
    await Promise.resolve()
    await Promise.resolve()
    expect(viewport.get()).toEqual({ width: 500, height: 800 })
    bridge.dispose()
  })

  it('ignores a late VKWebAppGetConfig response and viewport events after dispose', async () => {
    let resolveConfig!: (value: unknown) => void
    const pendingConfig = new Promise((resolve) => {
      resolveConfig = resolve
    })
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return pendingConfig
      return { result: true }
    })
    const bridge = createBridge({
      env: fakeEnv({ search: query, globals: { innerWidth: 390, innerHeight: 844 } }),
    })
    await bridge.connect()
    const viewport = bridge.require('viewport')
    const listeners = sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
    const seen: unknown[] = []
    viewport.subscribe((value) => seen.push(value))
    bridge.dispose()
    resolveConfig({ viewport_width: 500, viewport_height: 800 })
    await Promise.resolve()
    await Promise.resolve()
    for (const listener of listeners) {
      listener({
        detail: { type: 'VKWebAppUpdateConfig', data: { viewport_width: 520, viewport_height: 820 } },
      })
    }
    expect(seen).toEqual([])
    expect(viewport.get()).toEqual({ width: 390, height: 844 })
  })

  function subscribedListeners(): Array<(event: unknown) => void> {
    return sdk.subscribe.mock.calls.map((call) => call[0] as (event: unknown) => void)
  }

  function emitConfig(data: unknown): void {
    for (const listener of subscribedListeners()) {
      listener({ detail: { type: 'VKWebAppUpdateConfig', data } })
    }
  }

  it('maps VK integration values to host-placement fullscreen state and treats missing or unknown values as unknown', async () => {
    const readInitial = async (config: Record<string, unknown>) => {
      sdk.send.mockImplementation(async (method: string) => {
        if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
        if (method === 'VKWebAppGetConfig') return config
        return { result: true }
      })
      const bridge = createBridge({ env: fakeEnv({ search: query }) })
      await bridge.connect()
      await Promise.resolve()
      await Promise.resolve()
      const value = bridge.require('fullscreen').get()
      bridge.dispose()
      return value
    }
    expect(await readInitial({ integration: 'fullscreen' })).toEqual({ fullscreen: true, scope: 'host-placement' })
    expect(await readInitial({ integration: 'popup_fullscreen' })).toEqual({
      fullscreen: true,
      scope: 'host-placement',
    })
    expect(await readInitial({ integration: 'content' })).toEqual({ fullscreen: false, scope: 'host-placement' })
    expect(await readInitial({ integration: 'popup' })).toEqual({ fullscreen: false, scope: 'host-placement' })
    expect(await readInitial({ integration: 'embedded' })).toBeUndefined()
    expect(await readInitial({ integration: 42 })).toBeUndefined()
    expect(await readInitial({})).toBeUndefined()

    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return { integration: 'fullscreen' }
      return { result: true }
    })
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    await Promise.resolve()
    await Promise.resolve()
    const feature = bridge.require('fullscreen')
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    const seen: unknown[] = []
    feature.subscribe((value) => seen.push(value))
    emitConfig({ appearance: 'dark' })
    emitConfig({ viewport_width: 400 })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    expect(seen).toEqual([])
    emitConfig({ integration: 'content' })
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'host-placement' })
    emitConfig({ integration: 'unknown-mode' })
    expect(feature.get()).toBeUndefined()
    emitConfig({ integration: 'popup_fullscreen' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    expect(seen).toEqual([
      { fullscreen: false, scope: 'host-placement' },
      undefined,
      { fullscreen: true, scope: 'host-placement' },
    ])
    bridge.dispose()
  })

  it('subscribes before VKWebAppInit, applies early events and ignores stale initial config', async () => {
    let resolveInit!: () => void
    const pendingInit = new Promise<void>((resolve) => {
      resolveInit = resolve
    })
    let resolveConfig!: (value: unknown) => void
    const pendingConfig = new Promise((resolve) => {
      resolveConfig = resolve
    })
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppInit') return pendingInit
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return pendingConfig
      return { result: true }
    })
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    const connecting = bridge.connect()
    await vi.waitFor(() => expect(sdk.send).toHaveBeenCalledWith('VKWebAppInit'))
    expect(sdk.send).not.toHaveBeenCalledWith('VKWebAppGetConfig')
    expect(subscribedListeners()).toHaveLength(1)
    emitConfig({ integration: 'fullscreen' })
    resolveInit()
    await connecting
    expect(sdk.send).toHaveBeenCalledWith('VKWebAppGetConfig')
    const feature = bridge.require('fullscreen')
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })

    resolveConfig({ integration: 'content' })
    await Promise.resolve()
    await Promise.resolve()
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    emitConfig({ appearance: 'light' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    bridge.dispose()
  })

  it('lets initial integration apply after a partial update but not after an explicit event', async () => {
    const connectWith = async (eventBeforeInit: unknown) => {
      let resolveInit!: () => void
      const pendingInit = new Promise<void>((resolve) => {
        resolveInit = resolve
      })
      let resolveConfig!: (value: unknown) => void
      const pendingConfig = new Promise((resolve) => {
        resolveConfig = resolve
      })
      sdk.send.mockReset()
      sdk.subscribe.mockReset()
      sdk.unsubscribe.mockReset()
      sdk.send.mockImplementation(async (method: string) => {
        if (method === 'VKWebAppInit') return pendingInit
        if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
        if (method === 'VKWebAppGetConfig') return pendingConfig
        return { result: true }
      })
      const bridge = createBridge({ env: fakeEnv({ search: query }) })
      const connecting = bridge.connect()
      await vi.waitFor(() => expect(sdk.send).toHaveBeenCalledWith('VKWebAppInit'))
      emitConfig(eventBeforeInit)
      resolveInit()
      await connecting
      const feature = bridge.require('fullscreen')
      resolveConfig({ integration: 'fullscreen' })
      await Promise.resolve()
      await Promise.resolve()
      const value = feature.get()
      bridge.dispose()
      return value
    }
    expect(await connectWith({ appearance: 'dark' })).toEqual({ fullscreen: true, scope: 'host-placement' })
    expect(await connectWith({ integration: 'unknown-mode' })).toBeUndefined()
  })

  it('cleans up the fullscreen listener when VKWebAppInit fails', async () => {
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppInit') {
        throw { error_type: 'client_error', error_data: { error_reason: 'User denied' } }
      }
      return { result: true }
    })
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await expect(bridge.connect()).rejects.toMatchObject({ code: 'user_declined' })
    expect(sdk.subscribe).toHaveBeenCalledTimes(1)
    const listener = sdk.subscribe.mock.calls[0]?.[0]
    expect(sdk.unsubscribe).toHaveBeenCalledWith(listener)
    expect(sdk.send).not.toHaveBeenCalledWith('VKWebAppGetConfig')
  })

  it('gives OK no host fullscreen reading and uses only browser fallback', async () => {
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return { integration: 'fullscreen' }
      return { result: true }
    })
    const ok = createBridge({ env: fakeEnv({ search: `${query}&vk_client=ok` }) })
    await ok.connect()
    await Promise.resolve()
    await Promise.resolve()
    emitConfig({ integration: 'fullscreen' })
    expect(ok.supports('fullscreen')).toBe(false)
    expect(ok.feature('fullscreen')).toBeUndefined()
    ok.dispose()

    const documentElement = { nodeName: 'HTML' }
    const doc = {
      documentElement,
      fullscreenEnabled: true,
      fullscreenElement: documentElement as typeof documentElement | null,
      addEventListener() {},
      removeEventListener() {},
    }
    const okBrowser = createBridge({
      env: fakeEnv({ search: `${query}&vk_client=ok`, globals: { document: doc } }),
    })
    await okBrowser.connect()
    await Promise.resolve()
    await Promise.resolve()
    emitConfig({ integration: 'content' })
    expect(okBrowser.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
    okBrowser.dispose()

    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return { integration: 'content' }
      return { result: true }
    })
    doc.fullscreenElement = null
    const vk = createBridge({ env: fakeEnv({ search: query, globals: { document: doc } }) })
    await vk.connect()
    await Promise.resolve()
    await Promise.resolve()
    expect(vk.require('fullscreen').get()).toEqual({ fullscreen: false, scope: 'host-placement' })
    vk.dispose()
  })

  it('reads the initial config once and ignores fullscreen updates after disposal', async () => {
    let resolveConfig!: (value: unknown) => void
    const pendingConfig = new Promise((resolve) => {
      resolveConfig = resolve
    })
    sdk.send.mockImplementation(async (method: string) => {
      if (method === 'VKWebAppGetUserInfo') return { first_name: 'Ivan' }
      if (method === 'VKWebAppGetConfig') return pendingConfig
      return { result: true }
    })
    const bridge = createBridge({ env: fakeEnv({ search: query }) })
    await bridge.connect()
    expect(sdk.send.mock.calls.filter(([method]) => method === 'VKWebAppGetConfig')).toHaveLength(1)
    const feature = bridge.require('fullscreen')
    emitConfig({ integration: 'fullscreen' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    const seen: unknown[] = []
    feature.subscribe((value) => seen.push(value))
    bridge.dispose()
    resolveConfig({ integration: 'content' })
    await Promise.resolve()
    await Promise.resolve()
    emitConfig({ integration: 'content' })
    expect(seen).toEqual([])
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-placement' })
    expect(bridge.feature('fullscreen')).toBeUndefined()
  })
})
