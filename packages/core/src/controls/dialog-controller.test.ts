import { describe, expect, it, vi } from 'vitest'

import { isUnibridgeError } from '../errors'
import type { DialogFeature, PendingDialog } from '../types'
import { DialogController } from './dialog-controller'

function resolveAlert(current: PendingDialog | null | undefined): void {
  if (current?.kind === 'alert') current.resolve()
}

function fakeDialog(): DialogFeature {
  return {
    alert: vi.fn(async () => {}),
    confirm: vi.fn(async () => true),
    show: vi.fn(async () => 'ok'),
  }
}

describe('DialogController', () => {
  it('rejects with not_connected while pending', async () => {
    const controller = new DialogController()
    await expect(controller.alert('hi')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'not_connected',
    )
  })

  it('delegates to the native feature in native mode', async () => {
    const feature = fakeDialog()
    const controller = new DialogController()
    controller.setFeature(feature)
    controller.setMode('native')
    await controller.alert('hello')
    expect(feature.alert).toHaveBeenCalledWith('hello')
  })

  it('rejects unsupported_feature in fallback without a renderer', async () => {
    const controller = new DialogController()
    controller.setMode('fallback')
    await expect(controller.confirm('sure?')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'unsupported_feature',
    )
  })

  it('queues FIFO when a renderer is registered', async () => {
    const controller = new DialogController()
    controller.setMode('fallback')
    const off = controller.registerRenderer()
    const first = controller.alert('one')
    const second = controller.alert('two')
    expect(controller.getSnapshot().current).toMatchObject({ kind: 'alert', message: 'one' })
    resolveAlert(controller.getSnapshot().current)
    await first
    expect(controller.getSnapshot().current).toMatchObject({ kind: 'alert', message: 'two' })
    resolveAlert(controller.getSnapshot().current)
    await second
    expect(controller.getSnapshot().current).toBeNull()
    off()
  })

  it('makes resolve idempotent so double-clicks cannot skip the queue', async () => {
    const controller = new DialogController()
    controller.setMode('fallback')
    controller.registerRenderer()
    const first = controller.alert('one')
    void controller.alert('two')
    const current = controller.getSnapshot().current
    resolveAlert(current)
    resolveAlert(current)
    await first
    expect(controller.getSnapshot().current).toMatchObject({ message: 'two' })
  })

  it('rejects remaining dialogs on dispose', async () => {
    const controller = new DialogController()
    controller.setMode('fallback')
    controller.registerRenderer()
    const pending = controller.alert('hang')
    controller.dispose()
    await expect(pending).rejects.toSatisfy((error) => isUnibridgeError(error) && error.code === 'request_failed')
  })

  it('keeps the queue when a slot unregisters (StrictMode remount)', async () => {
    const controller = new DialogController()
    controller.setMode('fallback')
    const offSlot = controller.registerSlot()
    const pending = controller.alert('keep')
    offSlot()
    // slot unregistered, but another renderer may remount — queue must not wipe
    expect(controller.getSnapshot().current).toMatchObject({ message: 'keep' })
    controller.registerRenderer()
    resolveAlert(controller.getSnapshot().current)
    await pending
  })
})
