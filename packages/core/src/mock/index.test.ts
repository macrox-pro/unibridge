import { createControls } from '../controls/create-controls'
import { describe, expect, it } from 'vitest'

import { createMockBridge, MOCK_HOST_MARKER } from './index'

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
})
