import { describe, expect, it } from 'vitest'

import { createBridge } from '../bridge'
import { isUnibridgeError } from '../errors'
import { fakeEnv } from '../test-utils'
import type { AdapterSession, PlatformAdapter, PlatformDefinition } from '../types'
import { createControls } from './create-controls'

function readyAdapter(session: AdapterSession): PlatformAdapter {
  return {
    id: session.launch.platform,
    async connect() {
      return session
    },
  }
}

function define(id: AdapterSession['launch']['platform'], session: AdapterSession): PlatformDefinition {
  return {
    id,
    detect: () => true,
    load: async () => readyAdapter(session),
  }
}

describe('createControls', () => {
  it('starts in pending and moves to fallback on browser ready', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const controls = createControls(bridge)
    expect(controls.mainButton.getSnapshot().mode).toBe('pending')
    await bridge.connect()
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    expect(controls.backButton.getSnapshot().mode).toBe('fallback')
    expect(controls.dialog.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('eagerFallback skips pending on browser before connect', () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const controls = createControls(bridge, { eagerFallback: true })
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    controls.dispose()
    bridge.dispose()
  })

  it('uses native mode when drivers and features exist', async () => {
    const session: AdapterSession = {
      launch: { platform: 'telegram', os: 'unknown' },
      features: {
        backButton: { show() {}, hide() {}, onClick: () => () => {} },
        dialog: {
          alert: async () => {},
          confirm: async () => true,
          show: async () => null,
        },
      },
      drivers: {
        mainButton: { sync() {}, hide() {}, onClick: () => () => {} },
        secondaryButton: { sync() {}, hide() {}, onClick: () => () => {} },
      },
      native: {},
    }
    const bridge = createBridge({
      env: fakeEnv({ search: '?tgWebAppData=1' }),
      platforms: [define('telegram', session)],
      force: 'telegram',
    })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.backButton.getSnapshot().mode).toBe('native')
    expect(controls.mainButton.getSnapshot().mode).toBe('native')
    expect(controls.secondaryButton.getSnapshot().mode).toBe('native')
    expect(controls.dialog.getSnapshot().mode).toBe('native')
    controls.dispose()
    bridge.dispose()
  })

  it('dispose rejects queued fallback dialogs', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const controls = createControls(bridge)
    await bridge.connect()
    controls.dialog.registerRenderer()
    const pending = controls.dialog.alert('bye')
    controls.dispose()
    await expect(pending).rejects.toSatisfy((error) => isUnibridgeError(error) && error.code === 'request_failed')
    bridge.dispose()
  })

  it('attach can be called again after StrictMode remount pattern', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const controls = createControls(bridge)
    await bridge.connect()
    controls.dispose()
    // A fresh controls instance is the StrictMode-safe path; attach on a live one is idempotent
    const again = createControls(bridge)
    expect(again.mainButton.getSnapshot().mode).toBe('fallback')
    again.dispose()
    bridge.dispose()
  })

  it('bridge.dispose() returns attached controls to pending', async () => {
    const bridge = createBridge({ env: fakeEnv(), platforms: [] })
    const controls = createControls(bridge)
    await bridge.connect()
    expect(controls.mainButton.getSnapshot().mode).toBe('fallback')
    bridge.dispose()
    expect(controls.mainButton.getSnapshot().mode).toBe('pending')
    expect(controls.backButton.getSnapshot().mode).toBe('pending')
    expect(controls.dialog.getSnapshot().mode).toBe('pending')
    controls.dispose()
  })
})
