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
})
