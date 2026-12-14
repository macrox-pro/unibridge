import { describe, expect, it, vi } from 'vitest'

import { createBridge, definePlatform } from './bridge'
import { UnibridgeError } from './errors'
import { getBuiltinPlatforms } from './platforms/index'
import { fakeEnv } from './test-utils'
import type { PlatformAdapter } from './types'

const VK_QUERY = '?vk_app_id=1&vk_user_id=7&vk_platform=mobile_android&vk_language=ru&sign=abc'

describe('platform detection', () => {
  it('detects Telegram from the URL hash', () => {
    const bridge = createBridge({ env: fakeEnv({ hash: '#tgWebAppData=x&tgWebAppPlatform=ios' }) })
    expect(bridge.platform).toBe('telegram')
  })

  it('detects Telegram from stored init params', () => {
    const session = { __telegram__initParams: JSON.stringify({ tgWebAppPlatform: 'ios' }) }
    expect(createBridge({ env: fakeEnv({ session }) }).platform).toBe('telegram')
  })

  it('ignores empty Telegram init params left by the SDK script', () => {
    const session = { __telegram__initParams: '{}' }
    expect(createBridge({ env: fakeEnv({ session }) }).platform).toBe('browser')
  })

  it('detects MAX from the URL hash', () => {
    const bridge = createBridge({ env: fakeEnv({ hash: '#WebAppData=x&WebAppPlatform=ios' }) })
    expect(bridge.platform).toBe('max')
  })

  it('detects VK, including an OK host', () => {
    expect(createBridge({ env: fakeEnv({ search: VK_QUERY }) }).platform).toBe('vk')
    expect(createBridge({ env: fakeEnv({ search: `${VK_QUERY}&vk_client=ok` }) }).platform).toBe('vk')
  })

  it('remembers VK launch parameters after the query string is gone', () => {
    const session = { 'unibridge:vk-launch': VK_QUERY.slice(1) }
    expect(createBridge({ env: fakeEnv({ session }) }).platform).toBe('vk')
  })

  it('falls back to the browser adapter', async () => {
    const bridge = createBridge({ env: fakeEnv() })
    const launch = await bridge.connect()
    expect(launch).toMatchObject({ platform: 'browser', os: 'web' })
    expect(bridge.supports('share')).toBe(false)
    expect(bridge.supports('location')).toBe(false)
    expect(bridge.supports('safeArea')).toBe(false)
    expect(bridge.supports('links')).toBe(true)
    expect(bridge.supports('haptics')).toBe(false)
  })

  it('reads browser geolocation when navigator.geolocation is present', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback, error?: PositionErrorCallback) => {
      success({
        coords: {
          latitude: 10,
          longitude: 20,
          accuracy: 5,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON() {
            return this
          },
        },
        timestamp: 1,
        toJSON() {
          return this
        },
      })
      void error
    })
    const bridge = createBridge({
      env: fakeEnv({ globals: { navigator: { language: 'en', geolocation: { getCurrentPosition } } } }),
    })
    await bridge.connect()
    expect(bridge.supports('location')).toBe(true)
    await expect(bridge.require('location').get()).resolves.toEqual({ lat: 10, lng: 20, accuracy: 5 })
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)

    getCurrentPosition.mockImplementationOnce((_ok: PositionCallback, error?: PositionErrorCallback) => {
      error?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })
    })
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'user_declined' })

    getCurrentPosition.mockImplementationOnce((_ok: PositionCallback, error?: PositionErrorCallback) => {
      error?.({ code: 2, message: 'unavailable', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })
    })
    await expect(bridge.require('location').get()).rejects.toMatchObject({ code: 'request_failed' })
  })

  it('fails with platform_not_detected when the fallback is off', async () => {
    const bridge = createBridge({ env: fakeEnv(), fallback: false })
    expect(bridge.platform).toBeUndefined()
    await expect(bridge.connect()).rejects.toMatchObject({ code: 'platform_not_detected' })
    expect(bridge.getState().status).toBe('error')
  })

  it('honours force', () => {
    const bridge = createBridge({ env: fakeEnv(), force: 'max' })
    expect(bridge.platform).toBe('max')
  })

  it('includes every built-in platform when no build flags are defined', () => {
    expect(getBuiltinPlatforms().map((p) => p.id)).toEqual(['telegram', 'max', 'vk'])
  })
})

describe('bridge lifecycle', () => {
  const adapter: PlatformAdapter<{ tag: string }> = {
    id: 'acme',
    connect: async () => ({
      launch: { platform: 'acme', os: 'web' },
      features: { links: { openLink: vi.fn() } },
      native: { tag: 'sdk' },
    }),
  }
  const acme = definePlatform({ id: 'acme', detect: (env) => env.search.has('acme'), load: async () => adapter })

  it('supports custom platforms', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: '?acme=1' }), platforms: [acme] })
    expect(bridge.platform).toBe('acme')
    await bridge.connect()
    expect(bridge.native<{ tag: string }>().tag).toBe('sdk')
  })

  it('exposes immutable state snapshots and notifies subscribers', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: '?acme=1' }), platforms: [acme] })
    const listener = vi.fn()
    bridge.subscribe(listener)
    const before = bridge.getState()
    await bridge.connect()
    expect(bridge.getState()).not.toBe(before)
    expect(before.status).toBe('idle')
    expect(bridge.getState().status).toBe('ready')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('connects once', async () => {
    const load = vi.fn(async () => adapter)
    const bridge = createBridge({
      env: fakeEnv({ search: '?acme=1' }),
      platforms: [definePlatform({ ...acme, load })],
    })
    await Promise.all([bridge.connect(), bridge.connect()])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('throws not_connected before connect and unsupported_feature for missing features', async () => {
    const bridge = createBridge({ env: fakeEnv({ search: '?acme=1' }), platforms: [acme] })
    expect(() => bridge.launch).toThrow(UnibridgeError)
    await bridge.connect()
    expect(bridge.feature('haptics')).toBeUndefined()
    expect(() => bridge.require('haptics')).toThrowError(/not supported on acme/)
    expect(bridge.require('links')).toBeDefined()
  })

  it('wraps adapter failures into UnibridgeError', async () => {
    const broken = definePlatform({
      id: 'broken',
      detect: () => true,
      load: async () => ({
        id: 'broken',
        connect: async () => {
          throw new Error('boom')
        },
      }),
    })
    const bridge = createBridge({ env: fakeEnv(), platforms: [broken] })
    await expect(bridge.connect()).rejects.toMatchObject({ code: 'platform_unavailable' })
    expect(bridge.getState().error?.code).toBe('platform_unavailable')
  })
})
