import { createControls } from '../controls/create-controls'
import { fakeEnv } from '../test-utils'
import type { FullscreenSnapshot, ViewportSnapshot } from '../types'
import { describe, expect, it } from 'vitest'

import { createMockBridge, MOCK_HOST_MARKER, type MockNative, type MockViewportFeature } from './index'

describe('createMockBridge', () => {
  it('exposes the bundle marker on native', async () => {
    const bridge = createMockBridge({ platform: 'telegram' })
    await bridge.connect()
    expect(MOCK_HOST_MARKER).toContain('unibridge-mock-host')
    expect(bridge.native<{ marker: string }>().marker).toBe(MOCK_HOST_MARKER)
  })

  it('telegram: native back + button drivers for createControls', async () => {
    const bridge = createMockBridge({ platform: 'telegram' })
    await bridge.connect()
    const controls = createControls(bridge)
    expect(bridge.feature('backButton')).toBeDefined()
    expect(bridge.feature('dialog')).toBeDefined()
    expect(bridge.feature('location')).toBeDefined()
    expect(bridge.feature('phone')).toBeDefined()
    expect(bridge.feature('qr')).toBeDefined()
    expect(bridge.feature('share')).toBeUndefined()
    await expect(bridge.require('phone').request()).resolves.toEqual({})
    await expect(bridge.require('qr').scan()).resolves.toBe('mock-qr')
    controls.mainButton.acquire({ text: 'Go', onClick: () => {} })
    expect(controls.mainButton.getSnapshot().mode).toBe('native')
    controls.dispose()
    bridge.dispose()
  })

  it('max: native back, fallback main/dialog, has share, no location', async () => {
    const bridge = createMockBridge({ platform: 'max' })
    await bridge.connect()
    const controls = createControls(bridge)
    expect(bridge.feature('backButton')).toBeDefined()
    expect(bridge.feature('share')).toBeDefined()
    expect(bridge.feature('location')).toBeUndefined()
    expect(bridge.feature('safeArea')).toBeUndefined()
    controls.mainButton.acquire({ text: 'Go', onClick: () => {} })
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    expect(controls.backButton.getSnapshot().mode).toBe('native')
    controls.dispose()
    bridge.dispose()
  })

  it('vk host: fallback controls, location present', async () => {
    const bridge = createMockBridge({ platform: 'vk', host: 'vk' })
    await bridge.connect()
    expect(bridge.launch.extras?.vk?.client).toBe('vk')
    expect(bridge.feature('location')).toBeDefined()
    expect(bridge.feature('share')).toBeDefined()
    const controls = createControls(bridge)
    expect(controls.backButton.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('ok host: no location, client ok', async () => {
    const bridge = createMockBridge({ platform: 'vk', host: 'ok' })
    await bridge.connect()
    expect(bridge.launch.extras?.vk?.client).toBe('ok')
    expect(bridge.feature('location')).toBeUndefined()
    expect(bridge.feature('cloudStorage')).toBeUndefined()
    bridge.dispose()
  })

  it('browser: storage + location, all controls fallback, no mini-app user', async () => {
    const bridge = createMockBridge({ platform: 'browser' })
    await bridge.connect()
    expect(bridge.platform).toBe('browser')
    expect(bridge.launch.user).toBeUndefined()
    expect(bridge.launch.startParam).toBeUndefined()
    expect(bridge.feature('storage')).toBeDefined()
    expect(bridge.feature('location')).toBeDefined()
    expect(bridge.feature('share')).toBeUndefined()
    const controls = createControls(bridge)
    controls.mainButton.acquire({ text: 'X', onClick: () => {} })
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('viewport: deterministic fixture and event helper on every mock platform', async () => {
    for (const platform of ['telegram', 'max', 'vk', 'browser'] as const) {
      const bridge = createMockBridge({ platform })
      await bridge.connect()
      expect(bridge.supports('viewport')).toBe(true)
      const feature = bridge.require('viewport') as MockViewportFeature
      expect(feature.get()).toEqual({ width: 390, height: 844 })
      const seen: Array<ViewportSnapshot | undefined> = []
      const off = feature.subscribe((value) => seen.push(value))
      feature.publish({ width: 400, height: 800 })
      feature.publish({ width: 400, height: 800 })
      expect(seen).toEqual([{ width: 400, height: 800 }])
      off()
      feature.publish({ width: 320, height: 640 })
      expect(seen).toHaveLength(1)
      expect(feature.get()).toEqual({ width: 320, height: 640 })
      bridge.dispose()
    }
  })

  it('viewport: accepts an explicit fixture and can be omitted through feature overrides', async () => {
    const custom = createMockBridge({ platform: 'max', viewport: { width: 320, height: 480 } })
    await custom.connect()
    expect(custom.require('viewport').get()).toEqual({ width: 320, height: 480 })
    custom.dispose()

    const omitted = createMockBridge({ platform: 'browser', features: { viewport: undefined } })
    await omitted.connect()
    expect(omitted.supports('viewport')).toBe(false)
    expect(omitted.feature('viewport')).toBeUndefined()
    omitted.dispose()
  })

  it('fullscreen: telegram and vk expose scoped fixtures and a typed publish path including unknown', async () => {
    for (const [platform, scope] of [
      ['telegram', 'host-shell'],
      ['vk', 'host-placement'],
    ] as const) {
      const bridge = createMockBridge({ platform })
      await bridge.connect()
      expect(bridge.supports('fullscreen')).toBe(true)
      const feature = bridge.require('fullscreen')
      expect(feature.get()).toEqual({ fullscreen: false, scope })
      const publish = bridge.native<MockNative>().publishFullscreen
      expect(typeof publish).toBe('function')
      const seen: Array<FullscreenSnapshot | undefined> = []
      const off = feature.subscribe((value) => seen.push(value))
      publish?.({ fullscreen: true, scope })
      publish?.({ fullscreen: true, scope })
      publish?.({ fullscreen: false, scope })
      publish?.(undefined)
      expect(seen).toEqual([{ fullscreen: true, scope }, { fullscreen: false, scope }, undefined])
      off()
      publish?.({ fullscreen: true, scope })
      expect(seen).toHaveLength(3)
      expect(feature.get()).toEqual({ fullscreen: true, scope })
      bridge.dispose()
    }
  })

  it('fullscreen: accepts an explicit scoped fixture and respects feature omission', async () => {
    const custom = createMockBridge({
      platform: 'telegram',
      fullscreen: { fullscreen: true, scope: 'host-shell' },
    })
    await custom.connect()
    expect(custom.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'host-shell' })
    custom.dispose()

    const omitted = createMockBridge({ platform: 'vk', features: { fullscreen: undefined } })
    await omitted.connect()
    expect(omitted.supports('fullscreen')).toBe(false)
    expect(omitted.feature('fullscreen')).toBeUndefined()
    omitted.dispose()
  })

  it('fullscreen: mock request and exit publish scoped state changes', async () => {
    const bridge = createMockBridge({ platform: 'telegram' })
    await bridge.connect()
    const feature = bridge.require('fullscreen')
    const seen: Array<FullscreenSnapshot | undefined> = []
    feature.subscribe((value) => seen.push(value))

    await feature.request?.()
    expect(feature.get()).toEqual({ fullscreen: true, scope: 'host-shell' })
    await feature.exit?.()
    expect(feature.get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    expect(seen).toEqual([
      { fullscreen: true, scope: 'host-shell' },
      { fullscreen: false, scope: 'host-shell' },
    ])
    bridge.dispose()
  })

  it('fullscreen: max, ok and browser never fabricate a host reading and use browser fallback only', async () => {
    for (const options of [
      { platform: 'max' as const },
      { platform: 'vk' as const, host: 'ok' as const },
      { platform: 'browser' as const },
    ]) {
      const headless = createMockBridge(options)
      await headless.connect()
      expect(headless.supports('fullscreen')).toBe(false)
      expect(headless.feature('fullscreen')).toBeUndefined()
      expect(headless.native<MockNative>().publishFullscreen).toBeUndefined()
      headless.dispose()

      const documentElement = { nodeName: 'HTML' }
      const doc = {
        documentElement,
        fullscreenEnabled: true,
        fullscreenElement: documentElement,
        addEventListener() {},
        removeEventListener() {},
      }
      const env = fakeEnv({ globals: { document: doc } })
      const fallback = createMockBridge({ ...options, bridge: { env } })
      await fallback.connect()
      expect(fallback.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
      expect(fallback.native<MockNative>().publishFullscreen).toBeUndefined()
      fallback.dispose()
    }
  })

  it('fullscreen: applies bridge configuration policies to the mock host reading', async () => {
    const documentElement = { nodeName: 'HTML' }
    const doc = {
      documentElement,
      fullscreenEnabled: true,
      fullscreenElement: documentElement,
      addEventListener() {},
      removeEventListener() {},
    }
    const env = fakeEnv({ globals: { document: doc } })

    const hostFirst = createMockBridge({ platform: 'telegram', bridge: { env } })
    await hostFirst.connect()
    expect(hostFirst.require('fullscreen').get()).toEqual({ fullscreen: true, scope: 'document-target' })
    hostFirst.dispose()

    const hostOnly = createMockBridge({
      platform: 'telegram',
      bridge: { env, fullscreen: { policy: 'host-only' } },
    })
    await hostOnly.connect()
    expect(hostOnly.require('fullscreen').get()).toEqual({ fullscreen: false, scope: 'host-shell' })
    hostOnly.dispose()

    const browserOnly = createMockBridge({
      platform: 'telegram',
      bridge: { env, fullscreen: { policy: 'browser-only' } },
    })
    await browserOnly.connect()
    const browserFeature = browserOnly.require('fullscreen')
    expect(browserFeature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    browserOnly.native<MockNative>().publishFullscreen?.({ fullscreen: false, scope: 'host-shell' })
    expect(browserFeature.get()).toEqual({ fullscreen: true, scope: 'document-target' })
    browserOnly.dispose()

    const disabled = createMockBridge({ platform: 'telegram', bridge: { env, fullscreen: false } })
    await disabled.connect()
    expect(disabled.supports('fullscreen')).toBe(false)
    expect(disabled.feature('fullscreen')).toBeUndefined()
    disabled.dispose()
  })
})
