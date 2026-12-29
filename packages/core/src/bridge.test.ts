import { describe, expect, it, vi } from 'vitest'

import { createBridge, definePlatform } from './bridge'
import { createEnvironment } from './environment'
import { isUnibridgeError, UnibridgeError } from './errors'
import { getBuiltinPlatforms } from './platforms/index'
import { fakeEnv } from './test-utils'
import type { PlatformAdapter, ViewportSnapshot } from './types'
import { readBrowserViewport } from './viewport'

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
    expect(() => bridge.require('links')).toThrow(expect.objectContaining({ code: 'not_connected' }))
    expect(() => bridge.native()).toThrow(expect.objectContaining({ code: 'not_connected' }))
    expect(() => bridge.nativeOf('telegram')).toThrow(expect.objectContaining({ code: 'not_connected' }))
    expect(bridge.feature('links')).toBeUndefined()
    expect(bridge.supports('links')).toBe(false)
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

describe('dispose and reconnect', () => {
  function deferred<T>(): {
    promise: Promise<T>
    resolve: (value: T) => void
    reject: (cause: unknown) => void
  } {
    let resolve!: (value: T) => void
    let reject!: (cause: unknown) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }

  /** Platform whose `connect` resolves through a controllable gate. */
  function gatedPlatform() {
    const gate = deferred<void>()
    const disposeSpy = vi.fn()
    let connections = 0
    const slow = definePlatform({
      id: 'slow',
      detect: () => true,
      load: async () => ({
        id: 'slow',
        connect: async () => {
          const tag = connections + 1
          connections = tag
          await gate.promise
          return { launch: { platform: 'slow', os: 'web' }, features: {}, native: { tag }, dispose: disposeSpy }
        },
      }),
    })
    const create = () => createBridge({ env: fakeEnv({ search: '?slow=1' }), platforms: [slow], fallback: false })
    return { gate, disposeSpy, create }
  }

  it('dispose during connect rejects not_connected and disposes the late session', async () => {
    const { gate, disposeSpy, create } = gatedPlatform()
    const bridge = create()
    const pending = bridge.connect()
    bridge.dispose()
    await expect(pending).rejects.toSatisfy((error) => isUnibridgeError(error) && error.code === 'not_connected')
    expect(bridge.getState().status).toBe('idle')
    gate.resolve()
    await flushMicrotasks()
    expect(disposeSpy).toHaveBeenCalledTimes(1)
    expect(bridge.getState().status).toBe('idle')
  })

  it('dispose notifies subscribers with the idle snapshot', async () => {
    const { gate, create } = gatedPlatform()
    const bridge = create()
    gate.resolve()
    await bridge.connect()
    const listener = vi.fn()
    const off = bridge.subscribe(listener)
    listener.mockClear()
    bridge.dispose()
    expect(listener).toHaveBeenCalledTimes(1)
    const snapshot = bridge.getState()
    expect(snapshot.status).toBe('idle')
    expect(snapshot.launch).toBeUndefined()
    expect(snapshot.error).toBeUndefined()
    off()
  })

  it('a disposed bridge reconnects and subscribers keep receiving updates', async () => {
    const { gate, create } = gatedPlatform()
    const bridge = create()
    gate.resolve()
    await bridge.connect()
    const listener = vi.fn()
    bridge.subscribe(listener)
    bridge.dispose()
    await bridge.connect()
    expect(bridge.getState().status).toBe('ready')
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(3)
  })

  it('a stale connect cannot overwrite a newer session', async () => {
    const { gate, disposeSpy, create } = gatedPlatform()
    const bridge = create()
    const stale = bridge.connect()
    bridge.dispose()
    stale.catch(() => {})
    const fresh = bridge.connect()
    gate.resolve()
    await expect(fresh).resolves.toMatchObject({ platform: 'slow' })
    expect(bridge.getState().status).toBe('ready')
    expect(bridge.native<{ tag: number }>().tag).toBe(2)
    expect(disposeSpy).toHaveBeenCalledTimes(1)
    await flushMicrotasks()
  })

  it('connect retries after a failed attempt', async () => {
    let attempts = 0
    const flaky = definePlatform({
      id: 'flaky',
      detect: () => true,
      load: async () => ({
        id: 'flaky',
        connect: async () => {
          attempts += 1
          if (attempts === 1) throw new Error('first attempt fails')
          return { launch: { platform: 'flaky', os: 'web' }, features: {}, native: {} }
        },
      }),
    })
    const bridge = createBridge({ env: fakeEnv({ search: '?flaky=1' }), platforms: [flaky], fallback: false })
    await expect(bridge.connect()).rejects.toMatchObject({ code: 'platform_unavailable' })
    expect(bridge.getState().status).toBe('error')
    await expect(bridge.connect()).resolves.toMatchObject({ platform: 'flaky' })
    expect(bridge.getState().status).toBe('ready')
    expect(attempts).toBe(2)
  })

  it('force with an unregistered platform fails with platform_not_detected', async () => {
    const acme = definePlatform({
      id: 'acme',
      detect: () => true,
      load: async () => ({
        id: 'acme',
        connect: async () => ({ launch: { platform: 'acme', os: 'web' }, features: {}, native: {} }),
      }),
    })
    const bridge = createBridge({ env: fakeEnv(), force: 'vk', platforms: [acme] })
    expect(bridge.platform).toBeUndefined()
    await expect(bridge.connect()).rejects.toMatchObject({ code: 'platform_not_detected' })
    expect(bridge.getState().status).toBe('error')
  })
})

/** Lets the stale-session cleanup (two `await` hops) settle before asserting. */
async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('viewport feature', () => {
  const custom = definePlatform({
    id: 'custom',
    detect: () => true,
    load: async () => ({
      id: 'custom',
      connect: async () => ({ launch: { platform: 'custom', os: 'web' }, features: {}, native: {} }),
    }),
  })

  function browserViewportEnv(options: {
    width?: number
    height?: number
    visual?: { width?: number; height?: number }
  }) {
    const windowListeners = new Map<string, Set<() => void>>()
    const visualListeners = new Map<string, Set<() => void>>()
    const listen = (map: Map<string, Set<() => void>>, type: string, listener: () => void) => {
      const set = map.get(type) ?? new Set<() => void>()
      set.add(listener)
      map.set(type, set)
    }
    const unlisten = (map: Map<string, Set<() => void>>, type: string, listener: () => void) => {
      map.get(type)?.delete(listener)
    }
    const visual = options.visual
      ? {
          width: options.visual.width,
          height: options.visual.height,
          addEventListener: (type: string, listener: () => void) => listen(visualListeners, type, listener),
          removeEventListener: (type: string, listener: () => void) => unlisten(visualListeners, type, listener),
        }
      : undefined
    const globals: Record<string, unknown> = {
      innerWidth: options.width,
      innerHeight: options.height,
      addEventListener: (type: string, listener: () => void) => listen(windowListeners, type, listener),
      removeEventListener: (type: string, listener: () => void) => unlisten(windowListeners, type, listener),
    }
    if (visual) globals.visualViewport = visual
    const env = fakeEnv({ globals })
    const win = env.window as unknown as {
      innerWidth?: number
      innerHeight?: number
    }
    return {
      env,
      resizeWindow(width: number, height: number) {
        win.innerWidth = width
        win.innerHeight = height
        for (const listener of windowListeners.get('resize') ?? []) listener()
      },
      resizeVisual(width: number, height: number) {
        if (!visual) throw new Error('no visualViewport in this fake window')
        visual.width = width
        visual.height = height
        for (const listener of visualListeners.get('resize') ?? []) listener()
      },
      windowResizeListeners: () => windowListeners.get('resize')?.size ?? 0,
      visualResizeListeners: () => visualListeners.get('resize')?.size ?? 0,
    }
  }

  it('is absent before connect, on sessions without it, and after dispose or failed connect', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [custom] })
    expect(bridge.supports('viewport')).toBe(false)
    expect(bridge.feature('viewport')).toBeUndefined()
    expect(() => bridge.require('viewport')).toThrow(expect.objectContaining({ code: 'not_connected' }))
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(false)
    expect(bridge.feature('viewport')).toBeUndefined()
    expect(() => bridge.require('viewport')).toThrow(expect.objectContaining({ code: 'unsupported_feature' }))
    bridge.dispose()
    expect(bridge.feature('viewport')).toBeUndefined()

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
    const failed = createBridge({ env: fakeEnv(), platforms: [broken], fallback: false })
    await expect(failed.connect()).rejects.toMatchObject({ code: 'platform_unavailable' })
    expect(failed.supports('viewport')).toBe(false)
    expect(failed.feature('viewport')).toBeUndefined()
  })

  it('browser: exposes window dimensions, notifies on resize, suppresses equal values and cleans up', async () => {
    const vp = browserViewportEnv({ width: 390, height: 844 })
    const bridge = createBridge({ env: vp.env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(true)
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toEqual({ width: 390, height: 844 })
    expect(vp.windowResizeListeners()).toBe(1)

    const seen: Array<ViewportSnapshot | undefined> = []
    const off = viewport.subscribe((value) => seen.push(value))
    vp.resizeWindow(390, 700)
    expect(viewport.get()).toEqual({ width: 390, height: 700 })
    expect(seen).toEqual([{ width: 390, height: 700 }])
    vp.resizeWindow(390, 700)
    expect(seen).toHaveLength(1)

    off()
    vp.resizeWindow(400, 700)
    expect(seen).toHaveLength(1)
    expect(viewport.get()).toEqual({ width: 400, height: 700 })

    bridge.dispose()
    expect(vp.windowResizeListeners()).toBe(0)
    expect(bridge.feature('viewport')).toBeUndefined()
  })

  it('browser: prefers visualViewport and observes both sources until dispose', async () => {
    const vp = browserViewportEnv({ width: 400, height: 800, visual: { width: 390, height: 700 } })
    const bridge = createBridge({ env: vp.env })
    await bridge.connect()
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toEqual({ width: 390, height: 700 })
    expect(vp.windowResizeListeners()).toBe(1)
    expect(vp.visualResizeListeners()).toBe(1)

    const seen: Array<ViewportSnapshot | undefined> = []
    viewport.subscribe((value) => seen.push(value))
    vp.resizeWindow(410, 810)
    expect(seen).toEqual([])
    vp.resizeVisual(380, 650)
    expect(viewport.get()).toEqual({ width: 380, height: 650 })
    expect(seen).toEqual([{ width: 380, height: 650 }])

    bridge.dispose()
    expect(vp.windowResizeListeners()).toBe(0)
    expect(vp.visualResizeListeners()).toBe(0)
  })

  it('browser: falls back from invalid visualViewport sizes and handles invalid or missing sources safely', async () => {
    const fallback = browserViewportEnv({ width: 320, height: 480, visual: { width: 0, height: 480 } })
    const withInvalidVisual = createBridge({ env: fallback.env })
    await withInvalidVisual.connect()
    expect(withInvalidVisual.require('viewport').get()).toEqual({ width: 320, height: 480 })

    const invalid = browserViewportEnv({ width: 0, height: Number.NaN })
    const bridge = createBridge({ env: invalid.env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(true)
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toBeUndefined()
    const seen: Array<ViewportSnapshot | undefined> = []
    viewport.subscribe((value) => seen.push(value))
    invalid.resizeWindow(320, 480)
    expect(viewport.get()).toEqual({ width: 320, height: 480 })
    expect(seen).toEqual([{ width: 320, height: 480 }])
    invalid.resizeWindow(-1, 480)
    expect(viewport.get()).toBeUndefined()
    expect(seen).toEqual([{ width: 320, height: 480 }, undefined])

    const env = { ...fakeEnv(), window: undefined }
    const headless = createBridge({ env })
    await headless.connect()
    expect(headless.supports('viewport')).toBe(true)
    expect(headless.require('viewport').get()).toBeUndefined()
    const off = headless.require('viewport').subscribe(() => {})
    expect(typeof off).toBe('function')
    off()
    headless.dispose()
  })

  it('browser: environment creation and viewport reading are SSR-safe without a window', () => {
    vi.stubGlobal('window', undefined)
    try {
      const env = createEnvironment()
      expect(env.window).toBeUndefined()
      expect(readBrowserViewport(env.window)).toBeUndefined()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
