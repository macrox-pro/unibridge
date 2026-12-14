import { describe, expect, it } from 'vitest'

import { createBridge } from '../bridge'
import { fakeEnv } from '../test-utils'
import type { AdapterSession, PlatformAdapter, PlatformDefinition } from '../types'
import { createControls } from './create-controls'

function readyPlatform(session: AdapterSession): PlatformDefinition {
  const adapter: PlatformAdapter = {
    id: session.launch.platform,
    async connect() {
      return session
    },
  }
  return {
    id: session.launch.platform,
    detect: () => true,
    load: async () => adapter,
  }
}

describe('createControls platform fallbacks', () => {
  it('runs all four controls in fallback on VK without native button drivers', async () => {
    const session: AdapterSession = {
      launch: { platform: 'vk', os: 'ios', extras: { vk: { client: 'vk', appId: '1' } } },
      features: {},
      native: {},
    }
    const bridge = createBridge({
      env: fakeEnv({ search: '?vk_user_id=1&vk_app_id=1&sign=x' }),
      platforms: [readyPlatform(session)],
      force: 'vk',
    })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.backButton.getSnapshot().mode).toBe('fallback')
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('fallback')
    expect(controls.dialog.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('runs all four controls in fallback on OK (vk client) without native button drivers', async () => {
    const session: AdapterSession = {
      launch: { platform: 'vk', os: 'ios', extras: { vk: { client: 'ok', appId: '1' } } },
      features: {},
      native: {},
    }
    const bridge = createBridge({
      env: fakeEnv({ search: '?vk_user_id=1&vk_app_id=1&vk_client=ok&sign=x' }),
      platforms: [readyPlatform(session)],
      force: 'vk',
    })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.backButton.getSnapshot().mode).toBe('fallback')
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('fallback')
    expect(controls.dialog.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('uses native backButton on MAX and fallback for main/secondary/dialog', async () => {
    const session: AdapterSession = {
      launch: { platform: 'max', os: 'ios' },
      features: {
        backButton: { show() {}, hide() {}, onClick: () => () => {} },
      },
      native: {},
    }
    const bridge = createBridge({
      env: fakeEnv({ hash: '#WebAppData=x&WebAppPlatform=ios' }),
      platforms: [readyPlatform(session)],
      force: 'max',
    })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.backButton.getSnapshot().mode).toBe('native')
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('fallback')
    expect(controls.dialog.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('runs all four controls in fallback on browser and eagerFallback skips pending', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const pending = createControls(bridge)
    expect(pending.mainButton.getSnapshot().mode).toBe('pending')
    pending.dispose()

    const eager = createControls(bridge, { eagerFallback: true })
    expect(eager.backButton.getSnapshot().mode).toBe('fallback')
    expect(eager.mainButton.getSnapshot().mode).toBe('fallback')
    expect(eager.secondaryButton.getSnapshot().mode).toBe('fallback')
    expect(eager.dialog.getSnapshot().mode).toBe('fallback')

    await bridge.connect()
    expect(eager.mainButton.getSnapshot().mode).toBe('fallback')
    eager.dispose()
    bridge.dispose()
  })
})
