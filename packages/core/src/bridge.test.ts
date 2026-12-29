import { describe, expect, it, vi } from 'vitest'

import { createBridge, definePlatform } from './bridge'
import { createEnvironment } from './environment'
import { isUnibridgeError, UnibridgeError } from './errors'
import { getBuiltinPlatforms } from './platforms/index'
import { fakeEnv } from './test-utils'
import type {
  BridgeTimeouts,
  FeatureMap,
  FullscreenFeature,
  FullscreenSnapshot,
  PlatformAdapter,
  ViewportSnapshot,
} from './types'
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

describe('fullscreen feature', () => {
  function fakeFullscreenDocument(
    options: { enabled?: boolean; elementProperty?: 'present' | 'missing' | 'undefined'; document?: boolean } = {},
  ) {
    const listeners = new Set<() => void>()
    const document: Record<string, unknown> = {}
    const requestedTargets: Element[] = []
    let exitCalls = 0
    let requestFailure: unknown
    let exitFailure: unknown
    const documentElement = { nodeName: 'HTML' } as unknown as Element
    const appTarget = { nodeName: 'APP' } as unknown as Element
    const other = { nodeName: 'OTHER' } as unknown as Element
    const setFullscreen = (element: Element | null, dispatch = true) => {
      document.fullscreenElement = element
      if (dispatch) for (const listener of listeners) listener()
    }
    const request = (element: Element) => {
      requestedTargets.push(element)
      if (requestFailure !== undefined) return Promise.reject(requestFailure)
      setFullscreen(element)
      return Promise.resolve()
    }
    for (const element of [documentElement, appTarget, other]) {
      Object.defineProperty(element, 'requestFullscreen', { value: () => request(element) })
    }
    Object.assign(document, {
      documentElement,
      fullscreenEnabled: options.enabled ?? true,
      fullscreenElement: null,
      exitFullscreen() {
        exitCalls += 1
        if (exitFailure !== undefined) return Promise.reject(exitFailure)
        setFullscreen(null)
        return Promise.resolve()
      },
      addEventListener(type: string, listener: () => void) {
        if (type === 'fullscreenchange') listeners.add(listener)
      },
      removeEventListener(type: string, listener: () => void) {
        if (type === 'fullscreenchange') listeners.delete(listener)
      },
    })
    if (options.elementProperty === 'missing') delete document.fullscreenElement
    else if (options.elementProperty === 'undefined') document.fullscreenElement = undefined
    const env = fakeEnv({ globals: options.document === false ? {} : { document } })
    return {
      env,
      documentElement,
      appTarget,
      other,
      setFullscreen(element: Element | null, dispatch = true) {
        setFullscreen(element, dispatch)
      },
      requestedTargets,
      exitCalls: () => exitCalls,
      rejectRequest(cause: unknown) {
        requestFailure = cause
      },
      rejectExit(cause: unknown) {
        exitFailure = cause
      },
      listenerCount: () => listeners.size,
    }
  }

  function hostFullscreen(initial?: FullscreenSnapshot, controls?: Pick<FullscreenFeature, 'request' | 'exit'>) {
    let current = initial
    const handlers = new Set<(value: FullscreenSnapshot | undefined) => void>()
    const feature: FullscreenFeature = {
      get: () => current,
      subscribe(handler) {
        handlers.add(handler)
        return () => {
          handlers.delete(handler)
        }
      },
      ...controls,
    }
    return {
      feature,
      publish(value: FullscreenSnapshot | undefined) {
        current = value
        for (const handler of handlers) handler(current)
      },
      subscribers: () => handlers.size,
    }
  }

  function hostPlatform(createFeatures: () => Partial<FeatureMap>) {
    return definePlatform({
      id: 'custom-fullscreen',
      detect: () => true,
      load: async () => ({
        id: 'custom-fullscreen',
        connect: async () => ({
          launch: { platform: 'custom-fullscreen', os: 'web' as const },
          features: createFeatures(),
          native: {},
        }),
      }),
    })
  }

  it('is absent before connect, without eligible sources, when disabled, and after dispose', async () => {
    const browser = fakeFullscreenDocument()
    const host = hostFullscreen({ fullscreen: false, scope: 'host-shell' })
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    expect(bridge.supports('fullscreen')).toBe(false)
    expect(bridge.feature('fullscreen')).toBeUndefined()
    expect(() => bridge.require('fullscreen')).toThrow(expect.objectContaining({ code: 'not_connected' }))
    await bridge.connect()
    expect(bridge.supports('fullscreen')).toBe(true)
    expect(bridge.require('fullscreen').get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    expect(browser.listenerCount()).toBe(1)
    bridge.dispose()
    expect(browser.listenerCount()).toBe(0)
    expect(bridge.feature('fullscreen')).toBeUndefined()

    const headless = createBridge({ env: fakeEnv() })
    await headless.connect()
    expect(headless.supports('fullscreen')).toBe(false)
    expect(headless.feature('fullscreen')).toBeUndefined()
    headless.dispose()

    const disabledBrowser = fakeFullscreenDocument()
    const disabled = createBridge({
      env: disabledBrowser.env,
      platforms: [hostPlatform(() => ({ fullscreen: hostFullscreen().feature }))],
      fullscreen: false,
    })
    await disabled.connect()
    expect(disabled.supports('fullscreen')).toBe(false)
    expect(disabled.feature('fullscreen')).toBeUndefined()
    expect(disabledBrowser.listenerCount()).toBe(0)
    disabled.dispose()
  })

  it('browser: uses documentElement by default, compares identity, notifies on fullscreenchange and cleans up', async () => {
    const browser = fakeFullscreenDocument()
    const bridge = createBridge({ env: browser.env })
    await bridge.connect()
    expect(bridge.supports('fullscreen')).toBe(true)
    expect(browser.listenerCount()).toBe(1)
    const feature = bridge.require('fullscreen')
    const initial = feature.get()
    expect(initial).toEqual({ fullscreen: false, scope: 'document-target' })
    expect(feature.get()).toBe(initial)

    const seen: Array<FullscreenSnapshot | undefined> = []
    const off = feature.subscribe((value) => seen.push(value))
    browser.setFullscreen(browser.documentElement)
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    const fullscreenSnapshot = feature.get()
    expect(fullscreenSnapshot).not.toBe(initial)
    browser.setFullscreen(browser.other)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    expect(feature.get()).not.toBe(fullscreenSnapshot)
    browser.setFullscreen(browser.other)
    expect(seen).toEqual([
      { fullscreen: true, scope: 'document-target' },
      { fullscreen: false, scope: 'document-target' },
    ])

    off()
    browser.setFullscreen(browser.documentElement)
    expect(seen).toHaveLength(2)
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    bridge.dispose()
    expect(browser.listenerCount()).toBe(0)
  })

  it('browser: requests and exits the configured document target', async () => {
    const browser = fakeFullscreenDocument()
    const bridge = createBridge({
      env: browser.env,
      fullscreen: { resolveBrowserTarget: () => browser.appTarget },
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')

    await feature.request?.()
    expect(browser.requestedTargets).toEqual([browser.appTarget])
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })

    await feature.exit?.()
    expect(browser.exitCalls()).toBe(1)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    bridge.dispose()
  })

  it('browser: rejects request failures and falls back for read-only host placement', async () => {
    const browser = fakeFullscreenDocument()
    const host = hostFullscreen({ fullscreen: false, scope: 'host-placement' })
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const failure = new TypeError('fullscreen permission denied')
    browser.rejectRequest(failure)
    await expect(feature.request?.()).rejects.toMatchObject({ code: 'request_failed', cause: failure })

    browser.rejectRequest(undefined)
    await feature.request?.()
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    const exitFailure = new TypeError('fullscreen exit denied')
    browser.rejectExit(exitFailure)
    await expect(feature.exit?.()).rejects.toMatchObject({ code: 'request_failed', cause: exitFailure })
    browser.rejectExit(undefined)
    await feature.exit?.()
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'host-placement' })
    bridge.dispose()
  })

  it('routes host-first and browser-only commands through the selected controller', async () => {
    const browser = fakeFullscreenDocument()
    const requestHost = vi.fn(async () => {})
    const exitHost = vi.fn(async () => {})
    const host = hostFullscreen({ fullscreen: false, scope: 'host-shell' }, { request: requestHost, exit: exitHost })
    const hostFirst = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await hostFirst.connect()
    await hostFirst.require('fullscreen').exit?.()
    expect(exitHost).not.toHaveBeenCalled()
    await hostFirst.require('fullscreen').request?.()
    host.publish({ fullscreen: true, scope: 'host-shell' })
    await hostFirst.require('fullscreen').exit?.()
    expect(requestHost).toHaveBeenCalledOnce()
    expect(exitHost).toHaveBeenCalledOnce()
    expect(browser.requestedTargets).toEqual([])
    hostFirst.dispose()

    const hostOnlyBrowser = fakeFullscreenDocument()
    const hostOnlyRequest = vi.fn(async () => {})
    const hostOnlyExit = vi.fn(async () => {})
    const hostOnly = hostFullscreen(
      { fullscreen: false, scope: 'host-shell' },
      {
        request: hostOnlyRequest,
        exit: hostOnlyExit,
      },
    )
    const hostOnlyBridge = createBridge({
      env: hostOnlyBrowser.env,
      platforms: [hostPlatform(() => ({ fullscreen: hostOnly.feature }))],
      fullscreen: { policy: 'host-only' },
    })
    await hostOnlyBridge.connect()
    const hostOnlyFeature = hostOnlyBridge.require('fullscreen')
    await hostOnlyFeature.request?.()
    hostOnly.publish({ fullscreen: true, scope: 'host-shell' })
    await hostOnlyFeature.exit?.()
    expect(hostOnlyRequest).toHaveBeenCalledOnce()
    expect(hostOnlyExit).toHaveBeenCalledOnce()
    expect(hostOnlyBrowser.listenerCount()).toBe(0)
    expect(hostOnlyBrowser.requestedTargets).toEqual([])
    hostOnlyBridge.dispose()

    const browserOnlyExitHost = vi.fn(async () => {})
    const browserOnlyHost = hostFullscreen(
      { fullscreen: false, scope: 'host-shell' },
      {
        request: requestHost,
        exit: browserOnlyExitHost,
      },
    )
    const browserOnly = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: browserOnlyHost.feature }))],
      fullscreen: { policy: 'browser-only' },
    })
    await browserOnly.connect()
    const browserOnlyFeature = browserOnly.require('fullscreen')
    await browserOnlyFeature.request?.()
    expect(browser.requestedTargets).toEqual([browser.documentElement])
    expect(requestHost).toHaveBeenCalledOnce()
    await browserOnlyFeature.exit?.()
    expect(browser.exitCalls()).toBe(1)
    expect(browserOnlyExitHost).not.toHaveBeenCalled()
    browserOnly.dispose()
  })

  it('uses the active document target for an idempotent request and exit', async () => {
    const browser = fakeFullscreenDocument()
    browser.setFullscreen(browser.documentElement, false)
    const requestHost = vi.fn(async () => {})
    const exitHost = vi.fn(async () => {})
    const host = hostFullscreen({ fullscreen: false, scope: 'host-shell' }, { request: requestHost, exit: exitHost })
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')

    await feature.request?.()
    expect(requestHost).not.toHaveBeenCalled()
    expect(browser.requestedTargets).toEqual([])
    await feature.exit?.()
    expect(browser.exitCalls()).toBe(1)
    expect(exitHost).not.toHaveBeenCalled()

    await feature.request?.()
    expect(requestHost).toHaveBeenCalledOnce()
    bridge.dispose()
  })

  it.each([false, true])('rejects opposite operations while a host transition from %s is pending', async (initial) => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const request = vi.fn(() => pending)
    const exit = vi.fn(() => pending)
    const host = hostFullscreen({ fullscreen: initial, scope: 'host-shell' }, { request, exit })
    const bridge = createBridge({ env: fakeEnv(), platforms: [hostPlatform(() => ({ fullscreen: host.feature }))] })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const first = initial ? feature.exit!() : feature.request!()
    const repeat = initial ? feature.exit!() : feature.request!()
    await expect(initial ? feature.request!() : feature.exit!()).rejects.toMatchObject({ code: 'request_failed' })
    expect(request).toHaveBeenCalledTimes(initial ? 0 : 1)
    expect(exit).toHaveBeenCalledTimes(initial ? 1 : 0)
    finish()
    await expect(Promise.all([first, repeat])).resolves.toEqual([undefined, undefined])
    bridge.dispose()
  })

  it('rejects retained browser commands after disposal', async () => {
    const browser = fakeFullscreenDocument()
    const bridge = createBridge({ env: browser.env })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    bridge.dispose()
    await expect(feature.request!()).rejects.toMatchObject({ code: 'not_connected' })
    await expect(feature.exit!()).rejects.toMatchObject({ code: 'not_connected' })
    expect(browser.requestedTargets).toEqual([])
    expect(browser.exitCalls()).toBe(0)
  })

  it('settles a pending browser request on disposal while dispatching synchronously', async () => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const target = { requestFullscreen: vi.fn(() => pending) } as unknown as Element
    const browser = fakeFullscreenDocument()
    const bridge = createBridge({ env: browser.env, fullscreen: { resolveBrowserTarget: () => target } })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const entering = feature.request!()
    const repeated = feature.request!()
    expect(target.requestFullscreen).toHaveBeenCalledOnce()
    await expect(feature.exit!()).rejects.toMatchObject({ code: 'request_failed' })
    bridge.dispose()
    await expect(entering).rejects.toMatchObject({ code: 'not_connected' })
    await expect(repeated).rejects.toMatchObject({ code: 'not_connected' })
    finish()
  })

  it('shares a pending browser exit and rejects a concurrent request', async () => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const browser = fakeFullscreenDocument()
    browser.setFullscreen(browser.documentElement, false)
    const exit = vi.fn(() => pending)
    browser.env.window!.document.exitFullscreen = exit
    const bridge = createBridge({ env: browser.env })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const first = feature.exit!()
    const repeat = feature.exit!()
    await expect(feature.request!()).rejects.toMatchObject({ code: 'request_failed' })
    expect(exit).toHaveBeenCalledOnce()
    finish()
    await expect(Promise.all([first, repeat])).resolves.toEqual([undefined, undefined])
    bridge.dispose()
  })

  it('does not use browser exit to leave read-only host placement fullscreen', async () => {
    const browser = fakeFullscreenDocument()
    const host = hostFullscreen({ fullscreen: true, scope: 'host-placement' })
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')

    await expect(feature.exit?.()).rejects.toMatchObject({ code: 'unsupported_feature' })
    expect(browser.exitCalls()).toBe(0)
    bridge.dispose()
  })

  it('browser: honours a target resolver and reads an unresolved target later without fabricating false', async () => {
    const resolved = fakeFullscreenDocument()
    const resolveBrowserTarget = vi.fn((_document: Document) => resolved.appTarget)
    const bridge = createBridge({ env: resolved.env, fullscreen: { resolveBrowserTarget } })
    await bridge.connect()
    expect(resolveBrowserTarget).toHaveBeenCalledWith(resolved.env.window?.document)
    const feature = bridge.require('fullscreen')
    resolved.setFullscreen(resolved.documentElement)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    resolved.setFullscreen(resolved.appTarget)
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    bridge.dispose()

    const browser = fakeFullscreenDocument()
    browser.setFullscreen(browser.documentElement, false)
    let target: Element | null = null
    const unresolved = createBridge({
      env: browser.env,
      fullscreen: { resolveBrowserTarget: () => target },
    })
    await unresolved.connect()
    expect(unresolved.supports('fullscreen')).toBe(true)
    const pending = unresolved.require('fullscreen')
    expect(pending.get()).toBeUndefined()
    target = browser.documentElement
    browser.setFullscreen(browser.documentElement)
    expect(pending.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    unresolved.dispose()
  })

  it('treats missing or permission-blocked browser APIs as unknown rather than false', async () => {
    for (const options of [
      { enabled: false },
      { elementProperty: 'missing' as const },
      { elementProperty: 'undefined' as const },
      { document: false },
    ]) {
      const browser = fakeFullscreenDocument(options)
      const host = hostFullscreen()
      const withHost = createBridge({
        env: browser.env,
        platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
      })
      await withHost.connect()
      expect(withHost.supports('fullscreen')).toBe(true)
      expect(withHost.require('fullscreen').get()).toBeUndefined()
      expect(browser.listenerCount()).toBe(0)
      withHost.dispose()

      const browserOnly = createBridge({ env: browser.env })
      await browserOnly.connect()
      expect(browserOnly.supports('fullscreen')).toBe(false)
      expect(browserOnly.feature('fullscreen')).toBeUndefined()
      browserOnly.dispose()
    }
  })

  it('applies host-first, host-only, browser-only and explicit false precedence', async () => {
    const browser = fakeFullscreenDocument()
    browser.setFullscreen(browser.documentElement, false)
    const host = hostFullscreen()
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    host.publish({ fullscreen: false, scope: 'host-shell' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    browser.setFullscreen(null)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    host.publish(undefined)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    host.publish({ fullscreen: true, scope: 'host-shell' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-shell' })
    bridge.dispose()

    const hostOnlyBrowser = fakeFullscreenDocument()
    hostOnlyBrowser.setFullscreen(hostOnlyBrowser.documentElement, false)
    const hostOnlyHost = hostFullscreen()
    const hostOnly = createBridge({
      env: hostOnlyBrowser.env,
      platforms: [hostPlatform(() => ({ fullscreen: hostOnlyHost.feature }))],
      fullscreen: { policy: 'host-only' },
    })
    await hostOnly.connect()
    const hostOnlyFeature = hostOnly.require('fullscreen')
    expect(hostOnlyFeature.get()).toBeUndefined()
    expect(hostOnlyBrowser.listenerCount()).toBe(0)
    hostOnlyHost.publish({ fullscreen: false, scope: 'host-shell' })
    expect(hostOnlyFeature.get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    hostOnly.dispose()

    const noHostOnly = createBridge({ env: hostOnlyBrowser.env, fullscreen: { policy: 'host-only' } })
    await noHostOnly.connect()
    expect(noHostOnly.supports('fullscreen')).toBe(false)
    noHostOnly.dispose()

    const browserOnlyBrowser = fakeFullscreenDocument()
    browserOnlyBrowser.setFullscreen(browserOnlyBrowser.documentElement, false)
    const browserOnlyHost = hostFullscreen({ fullscreen: false, scope: 'host-shell' })
    const browserOnly = createBridge({
      env: browserOnlyBrowser.env,
      platforms: [hostPlatform(() => ({ fullscreen: browserOnlyHost.feature }))],
      fullscreen: { policy: 'browser-only' },
    })
    await browserOnly.connect()
    expect(browserOnly.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
    expect(browserOnlyHost.subscribers()).toBe(0)
    browserOnlyHost.publish({ fullscreen: false, scope: 'host-shell' })
    expect(browserOnly.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
    browserOnly.dispose()

    const blockedBrowser = fakeFullscreenDocument({ enabled: false })
    const blockedHost = hostFullscreen({ fullscreen: false, scope: 'host-shell' })
    const browserOnlyBlocked = createBridge({
      env: blockedBrowser.env,
      platforms: [hostPlatform(() => ({ fullscreen: blockedHost.feature }))],
      fullscreen: { policy: 'browser-only' },
    })
    await browserOnlyBlocked.connect()
    expect(browserOnlyBlocked.supports('fullscreen')).toBe(false)
    expect(browserOnlyBlocked.feature('fullscreen')).toBeUndefined()
    browserOnlyBlocked.dispose()
  })

  it('suppresses duplicates and notifies on scope, source and knownness changes with stable snapshots', async () => {
    const browser = fakeFullscreenDocument()
    const host = hostFullscreen()
    const bridge = createBridge({
      env: browser.env,
      platforms: [hostPlatform(() => ({ fullscreen: host.feature }))],
    })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const seen: Array<FullscreenSnapshot | undefined> = []
    feature.subscribe((value) => seen.push(value))

    const browserSnapshot = feature.get()
    expect(browserSnapshot).toEqual({ fullscreen: false, scope: 'document-target' })
    browser.setFullscreen(browser.other)
    expect(seen).toEqual([])
    expect(feature.get()).toBe(browserSnapshot)

    host.publish({ fullscreen: false, scope: 'host-shell' })
    expect(seen).toHaveLength(1)
    expect(seen[0]).toEqual({ fullscreen: false, scope: 'host-shell' })
    const hostFalse = feature.get()
    expect(hostFalse).not.toBe(browserSnapshot)

    host.publish({ fullscreen: false, scope: 'host-shell' })
    expect(seen).toHaveLength(1)
    expect(feature.get()).toBe(hostFalse)

    host.publish({ fullscreen: false, scope: 'host-placement' })
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual({ fullscreen: false, scope: 'host-placement' })
    const placementFalse = feature.get()

    host.publish({ fullscreen: true, scope: 'host-placement' })
    expect(seen).toHaveLength(3)
    expect(seen[2]).toEqual({ fullscreen: true, scope: 'host-placement' })

    host.publish(undefined)
    expect(seen).toHaveLength(4)
    expect(seen[3]).toEqual({ fullscreen: false, scope: 'document-target' })
    expect(feature.get()).not.toBe(placementFalse)

    browser.setFullscreen(browser.documentElement)
    expect(seen).toHaveLength(5)
    expect(seen[4]).toEqual({ fullscreen: true, scope: 'document-target' })
    bridge.dispose()
  })

  it('releases host and browser subscriptions on dispose, reconnect and stale sessions', async () => {
    const browser = fakeFullscreenDocument()
    const hosts: Array<ReturnType<typeof hostFullscreen>> = []
    const platform = definePlatform({
      id: 'gated-fullscreen',
      detect: () => true,
      load: async () => ({
        id: 'gated-fullscreen',
        connect: async () => {
          const host = hostFullscreen({ fullscreen: false, scope: 'host-shell' })
          hosts.push(host)
          return {
            launch: { platform: 'gated-fullscreen', os: 'web' as const },
            features: { fullscreen: host.feature },
            native: {},
          }
        },
      }),
    })
    const bridge = createBridge({ env: browser.env, platforms: [platform] })
    await bridge.connect()
    expect(hosts[0]!.subscribers()).toBe(1)
    expect(browser.listenerCount()).toBe(1)
    bridge.dispose()
    expect(hosts[0]!.subscribers()).toBe(0)
    expect(browser.listenerCount()).toBe(0)
    await bridge.connect()
    expect(hosts).toHaveLength(2)
    expect(hosts[0]!.subscribers()).toBe(0)
    expect(hosts[1]!.subscribers()).toBe(1)
    expect(browser.listenerCount()).toBe(1)
    const feature = bridge.require('fullscreen')
    hosts[1]!.publish({ fullscreen: true, scope: 'host-shell' })
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-shell' })
    bridge.dispose()
    expect(hosts[1]!.subscribers()).toBe(0)
    expect(browser.listenerCount()).toBe(0)

    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const disposed = vi.fn()
    const staleHost = hostFullscreen({ fullscreen: false, scope: 'host-shell' })
    const staleBrowser = fakeFullscreenDocument()
    const slow = definePlatform({
      id: 'slow-fullscreen',
      detect: () => true,
      load: async () => ({
        id: 'slow-fullscreen',
        connect: async () => {
          await gate
          return {
            launch: { platform: 'slow-fullscreen', os: 'web' as const },
            features: { fullscreen: staleHost.feature },
            native: {},
            dispose: disposed,
          }
        },
      }),
    })
    const slowBridge = createBridge({ env: staleBrowser.env, platforms: [slow], fallback: false })
    const pending = slowBridge.connect()
    slowBridge.dispose()
    await expect(pending).rejects.toMatchObject({ code: 'not_connected' })
    release()
    await flushMicrotasks()
    await flushMicrotasks()
    expect(disposed).toHaveBeenCalledTimes(1)
    expect(staleHost.subscribers()).toBe(0)
    expect(staleBrowser.listenerCount()).toBe(0)
  })
})

describe('timeouts', () => {
  const invalid = [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2_147_483_648, '1000']

  it('validates timeouts and keeps defaults for omitted fields', () => {
    const env = fakeEnv()
    for (const value of invalid) {
      for (const name of ['sdkLoadMs', 'fullscreenTransitionMs'] as const) {
        expect(() => createBridge({ env, timeouts: { [name]: value } as BridgeTimeouts })).toThrow(
          expect.objectContaining({ code: 'invalid_argument', message: expect.stringContaining(`timeouts.${name}`) }),
        )
      }
    }
    for (const value of [1, 2_147_483_647]) {
      expect(() => createBridge({ env, timeouts: { sdkLoadMs: value, fullscreenTransitionMs: value } })).not.toThrow()
    }
    expect(() => createBridge({ env, timeouts: {} })).not.toThrow()
    expect(() => createBridge({ env, timeouts: { sdkLoadMs: undefined } })).not.toThrow()
  })

  it('applies timeouts.sdkLoadMs to SDK loading, 15 seconds by default', async () => {
    // Load the adapter first: its dynamic import waits on real I/O that fake timers cannot advance.
    await import('./platforms/telegram.adapter')
    vi.useFakeTimers()
    try {
      const cases = [
        { timeouts: { sdkLoadMs: 2_000 }, limit: 2_000 },
        { timeouts: {}, limit: 15_000 },
      ]
      for (const { timeouts, limit } of cases) {
        const scripts: Array<{ src: string }> = []
        const document = {
          createElement: () => ({ src: '', async: false, addEventListener() {}, removeEventListener() {} }),
          head: { appendChild: (script: { src: string }) => scripts.push(script) },
        }
        // A fresh window per case: the script cache is keyed by window.
        const env = fakeEnv({ hash: '#tgWebAppData=x&tgWebAppPlatform=ios', globals: { document } })
        const bridge = createBridge({
          env,
          sdkUrls: { telegram: 'https://example.test/sdk.js' },
          timeouts,
        })

        const connecting = bridge.connect()
        const outcome = expect(connecting).rejects.toMatchObject({ code: 'sdk_load_failed' })
        await vi.advanceTimersByTimeAsync(limit - 1)
        expect(bridge.getState().status).toBe('connecting')
        await vi.advanceTimersByTimeAsync(1)
        await outcome
        expect(bridge.getState()).toMatchObject({ status: 'error', error: { code: 'sdk_load_failed' } })
        expect(scripts).toHaveLength(1)
      }
    } finally {
      vi.useRealTimers()
    }
  })
})
