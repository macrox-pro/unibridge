import { describe, expect, it, vi } from 'vitest'

import { createBridge } from '../bridge'
import { fakeEnv } from '../test-utils'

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
      getViewportSize: vi.fn(async (): Promise<{ width: string; height: string }> => ({ width: '390', height: '700' })),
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
    expect(mobile.supports('safeArea')).toBe(false)
    expect(mobile.require('secureStorage').limits.maxKeys).toBe(10)
    await expect(mobile.require('secureStorage').get('k')).resolves.toBe('s')

    const desktop = createBridge({ env: maxEnv('desktop').env })
    await desktop.connect()
    expect(desktop.supports('haptics')).toBe(false)
    expect(desktop.supports('storage')).toBe(false)
    expect(desktop.supports('secureStorage')).toBe(false)
    expect(desktop.supports('share')).toBe(false)
    expect(desktop.supports('location')).toBe(false)
    expect(desktop.supports('safeArea')).toBe(false)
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

  it('does not expose dialog', async () => {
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

  it('exposes viewport as an asynchronous string snapshot without blocking connect', async () => {
    const { env, WebApp } = maxEnv('ios')
    let resolveSize!: (value: { width: string; height: string }) => void
    const pending = new Promise<{ width: string; height: string }>((resolve) => {
      resolveSize = resolve
    })
    WebApp.getViewportSize.mockReturnValueOnce(pending)
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(true)
    const viewport = bridge.require('viewport')
    expect(viewport.get()).toBeUndefined()
    expect(WebApp.getViewportSize).toHaveBeenCalledTimes(1)

    const seen: unknown[] = []
    const off = viewport.subscribe((value) => seen.push(value))
    resolveSize({ width: '390.5', height: '700' })
    await Promise.resolve()
    await Promise.resolve()
    expect(viewport.get()).toEqual({ width: 390.5, height: 700 })
    expect(seen).toEqual([{ width: 390.5, height: 700 }])
    expect(WebApp.getViewportSize).toHaveBeenCalledTimes(1)
    off()
    bridge.dispose()
  })

  it('ignores invalid or incomplete getViewportSize payloads', async () => {
    const invalidPayloads: Array<{ width?: string; height?: string }> = [
      { width: '0', height: '700' },
      { width: '-1', height: '700' },
      { width: 'abc', height: '700' },
      { width: '', height: '700' },
      { width: 'NaN', height: '700' },
      { width: '390' },
      { height: '700' },
    ]
    for (const payload of invalidPayloads) {
      const { env, WebApp } = maxEnv('android')
      WebApp.getViewportSize.mockResolvedValueOnce(payload as { width: string; height: string })
      const bridge = createBridge({ env })
      await bridge.connect()
      const seen: unknown[] = []
      bridge.require('viewport').subscribe((value) => seen.push(value))
      await Promise.resolve()
      await Promise.resolve()
      expect(bridge.require('viewport').get()).toBeUndefined()
      expect(seen).toEqual([])
      bridge.dispose()
    }
  })

  it('ignores rejected or throwing getViewportSize and omits the feature when the method is unavailable', async () => {
    const rejected = maxEnv('ios')
    rejected.WebApp.getViewportSize.mockRejectedValueOnce(new Error('bridge failure'))
    const failedBridge = createBridge({ env: rejected.env })
    await failedBridge.connect()
    await Promise.resolve()
    await Promise.resolve()
    expect(failedBridge.supports('viewport')).toBe(true)
    expect(failedBridge.require('viewport').get()).toBeUndefined()
    failedBridge.dispose()

    const throwing = maxEnv('ios')
    throwing.WebApp.getViewportSize.mockImplementationOnce(() => {
      throw new Error('sync failure')
    })
    const thrownBridge = createBridge({ env: throwing.env })
    await thrownBridge.connect()
    expect(thrownBridge.require('viewport').get()).toBeUndefined()
    thrownBridge.dispose()

    const unavailable = maxEnv('ios')
    delete (unavailable.WebApp as { getViewportSize?: unknown }).getViewportSize
    const bridge = createBridge({ env: unavailable.env })
    await bridge.connect()
    expect(bridge.supports('viewport')).toBe(false)
    expect(bridge.feature('viewport')).toBeUndefined()
    bridge.dispose()
  })

  it('ignores a getViewportSize result that settles after dispose and restarts on reconnect', async () => {
    const { env, WebApp } = maxEnv('ios')
    let resolveLate!: (value: { width: string; height: string }) => void
    const late = new Promise<{ width: string; height: string }>((resolve) => {
      resolveLate = resolve
    })
    WebApp.getViewportSize.mockReturnValueOnce(late)
    const bridge = createBridge({ env })
    await bridge.connect()
    const firstFeature = bridge.require('viewport')
    const seen: unknown[] = []
    firstFeature.subscribe((value) => seen.push(value))
    bridge.dispose()
    resolveLate({ width: '500', height: '900' })
    await Promise.resolve()
    await Promise.resolve()
    expect(seen).toEqual([])
    expect(firstFeature.get()).toBeUndefined()

    await bridge.connect()
    await Promise.resolve()
    await Promise.resolve()
    expect(WebApp.getViewportSize).toHaveBeenCalledTimes(2)
    expect(bridge.require('viewport').get()).toEqual({ width: 390, height: 700 })
    bridge.dispose()
  })

  it('has no host fullscreen reading and uses the browser fallback only when available and allowed', async () => {
    const headless = createBridge({ env: maxEnv('ios').env })
    await headless.connect()
    expect(headless.supports('fullscreen')).toBe(false)
    expect(headless.feature('fullscreen')).toBeUndefined()
    headless.dispose()

    const listeners = new Set<() => void>()
    const documentElement = { nodeName: 'HTML' }
    const other = { nodeName: 'OTHER' }
    const doc = {
      documentElement,
      fullscreenEnabled: true,
      fullscreenElement: null as Element | null,
      addEventListener(type: string, listener: () => void) {
        if (type === 'fullscreenchange') listeners.add(listener)
      },
      removeEventListener(type: string, listener: () => void) {
        if (type === 'fullscreenchange') listeners.delete(listener)
      },
    }
    const setFullscreen = (element: Element | null) => {
      doc.fullscreenElement = element
      for (const listener of listeners) listener()
    }
    const { env } = maxEnv('ios')
    ;(env.window as unknown as { document?: unknown }).document = doc
    const bridge = createBridge({ env })
    await bridge.connect()
    expect(bridge.supports('fullscreen')).toBe(true)
    const feature = bridge.require('fullscreen')
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    setFullscreen(documentElement as Element)
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    setFullscreen(other as Element)
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'document-target' })
    bridge.dispose()
    expect(listeners.size).toBe(0)

    const hostOnlyEnv = maxEnv('android').env
    ;(hostOnlyEnv.window as unknown as { document?: unknown }).document = doc
    const hostOnly = createBridge({ env: hostOnlyEnv, fullscreen: { policy: 'host-only' } })
    await hostOnly.connect()
    expect(hostOnly.supports('fullscreen')).toBe(false)
    expect(hostOnly.feature('fullscreen')).toBeUndefined()
    hostOnly.dispose()

    const disabledEnv = maxEnv('android').env
    ;(disabledEnv.window as unknown as { document?: unknown }).document = doc
    const disabled = createBridge({ env: disabledEnv, fullscreen: false })
    await disabled.connect()
    expect(disabled.supports('fullscreen')).toBe(false)
    expect(listeners.size).toBe(0)
    disabled.dispose()
  })

  it('maps a refused contact and failed QR scans', async () => {
    const { env, WebApp } = maxEnv('ios')
    const bridge = createBridge({ env })
    await bridge.connect()

    WebApp.requestContact.mockRejectedValueOnce({ error: { code: 'refused' } })
    await expect(bridge.require('phone').request()).rejects.toMatchObject({ code: 'user_declined' })
    WebApp.requestContact.mockRejectedValueOnce(new Error('bridge failure'))
    await expect(bridge.require('phone').request()).rejects.toMatchObject({ code: 'request_failed' })

    WebApp.openCodeReader.mockResolvedValueOnce({ value: '' })
    await expect(bridge.require('qr').scan()).rejects.toMatchObject({ code: 'user_declined' })
    WebApp.openCodeReader.mockRejectedValueOnce(new Error('camera busy'))
    await expect(bridge.require('qr').scan()).rejects.toMatchObject({ code: 'request_failed' })
  })

  it('forwards lifecycle, links, closing confirmation and the back button', async () => {
    const { env, WebApp } = maxEnv('ios')
    const bridge = createBridge({ env })
    await bridge.connect()

    bridge.require('lifecycle').ready()
    bridge.require('lifecycle').close()
    expect(WebApp.ready).toHaveBeenCalledOnce()
    expect(WebApp.close).toHaveBeenCalledOnce()
    bridge.require('links').openLink('https://example.com')
    expect(WebApp.openLink).toHaveBeenCalledWith('https://example.com')
    bridge.require('closingConfirmation').set(true)
    bridge.require('closingConfirmation').set(false)
    expect(WebApp.enableClosingConfirmation).toHaveBeenCalledOnce()
    expect(WebApp.disableClosingConfirmation).toHaveBeenCalledOnce()

    const back = bridge.require('backButton')
    const pressed = vi.fn()
    back.show()
    const off = back.onClick(pressed)
    expect(WebApp.BackButton.show).toHaveBeenCalledOnce()
    expect(WebApp.BackButton.onClick).toHaveBeenCalledWith(pressed)
    off()
    expect(WebApp.BackButton.offClick).toHaveBeenCalledWith(pressed)
    back.hide()
    expect(WebApp.BackButton.hide).toHaveBeenCalledOnce()
  })

  it('loads the SDK within timeouts.sdkLoadMs', async () => {
    // Load the adapter first: its dynamic import waits on real I/O that fake timers cannot advance.
    await import('./max.adapter')
    vi.useFakeTimers()
    try {
      const scripts: Array<{ src: string }> = []
      const document = {
        createElement: () => ({ src: '', async: false, addEventListener() {}, removeEventListener() {} }),
        head: { appendChild: (script: { src: string }) => scripts.push(script) },
      }
      const env = fakeEnv({ hash: '#WebAppData=x&WebAppPlatform=ios', globals: { document } })
      const bridge = createBridge({
        env,
        sdkUrls: { max: 'https://example.test/max.js' },
        timeouts: { sdkLoadMs: 3_000 },
      })

      const connecting = bridge.connect()
      const outcome = expect(connecting).rejects.toMatchObject({ code: 'sdk_load_failed' })
      await vi.advanceTimersByTimeAsync(2_999)
      expect(bridge.getState().status).toBe('connecting')
      await vi.advanceTimersByTimeAsync(1)
      await outcome
      expect(bridge.getState()).toMatchObject({ status: 'error', error: { code: 'sdk_load_failed' } })
      expect(scripts).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
