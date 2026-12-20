import { assertDialog } from '../dialog'
import { UnibridgeError } from '../errors'
import type { ControlMode, DialogFeature, DialogRequest, DialogState, PendingDialog, Unsubscribe } from '../types'

interface QueueEntry {
  dialog?: PendingDialog
  reject: (error: UnibridgeError) => void
  settled: boolean
}

/**
 * FIFO dialog controller.
 * Native mode delegates to `DialogFeature`; fallback queues when a renderer is mounted.
 */
export class DialogController {
  private mode: ControlMode = 'pending'
  private feature: DialogFeature | undefined
  private readonly queue: QueueEntry[] = []
  private readonly listeners = new Set<() => void>()
  private slotCount = 0
  private rendererCount = 0
  private snapshot: DialogState
  private disposed = false

  constructor() {
    this.snapshot = this.buildSnapshot()
  }

  setMode(mode: ControlMode): void {
    if (this.disposed || this.mode === mode) return
    this.mode = mode
    this.refresh()
  }

  setFeature(feature: DialogFeature | undefined): void {
    if (this.disposed) return
    this.feature = feature
    this.refresh()
  }

  alert(message: string): Promise<void> {
    return this.run('alert', message) as Promise<void>
  }

  confirm(message: string): Promise<boolean> {
    return this.run('confirm', message) as Promise<boolean>
  }

  show(request: DialogRequest): Promise<string | null> {
    assertDialog(request)
    return this.run('show', request) as Promise<string | null>
  }

  getSnapshot(): DialogState {
    return this.snapshot
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /**
   * Mounts the dialog surface. A slot renders queued dialogs, so it also counts toward
   * `rendererCount`; call `registerRenderer()` only for renderers mounted without a slot.
   */
  registerSlot(): Unsubscribe {
    this.slotCount += 1
    this.rendererCount += 1
    this.refresh()
    return () => {
      this.slotCount = Math.max(0, this.slotCount - 1)
      this.rendererCount = Math.max(0, this.rendererCount - 1)
      this.refresh()
    }
  }

  registerRenderer(): Unsubscribe {
    this.rendererCount += 1
    this.refresh()
    return () => {
      this.rendererCount = Math.max(0, this.rendererCount - 1)
      this.refresh()
    }
  }

  hasActiveSlot(): boolean {
    return this.slotCount > 0
  }

  hasRenderer(): boolean {
    return this.rendererCount > 0
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    const pending = this.queue.splice(0)
    for (const entry of pending) {
      if (entry.settled) continue
      entry.settled = true
      entry.reject(new UnibridgeError('request_failed', 'Controls disposed while a dialog was pending'))
    }
    this.listeners.clear()
    this.slotCount = 0
    this.rendererCount = 0
    this.feature = undefined
    this.mode = 'pending'
    this.snapshot = this.buildSnapshot()
  }

  private run(kind: 'alert' | 'confirm' | 'show', payload: string | DialogRequest): Promise<unknown> {
    if (this.disposed) {
      return Promise.reject(new UnibridgeError('request_failed', 'Controls disposed'))
    }
    if (this.mode === 'pending') {
      return Promise.reject(new UnibridgeError('not_connected', 'The bridge is not connected yet'))
    }
    if (this.mode === 'native' && this.feature) {
      if (kind === 'alert') return this.feature.alert(payload as string)
      if (kind === 'confirm') return this.feature.confirm(payload as string)
      return this.feature.show(payload as DialogRequest)
    }
    if (this.mode !== 'fallback' || this.rendererCount === 0) {
      return Promise.reject(new UnibridgeError('unsupported_feature', 'No dialog fallback renderer is registered'))
    }

    return new Promise<unknown>((resolve, reject) => {
      const entry: QueueEntry = { settled: false, reject }

      const finish = (value: unknown): void => {
        if (entry.settled || this.disposed) return
        entry.settled = true
        const index = this.queue.indexOf(entry)
        if (index >= 0) this.queue.splice(index, 1)
        this.refresh()
        resolve(value)
      }

      entry.dialog =
        kind === 'alert'
          ? { kind: 'alert', message: payload as string, resolve: () => finish(undefined) }
          : kind === 'confirm'
            ? { kind: 'confirm', message: payload as string, resolve: (ok) => finish(ok) }
            : { kind: 'show', request: payload as DialogRequest, resolve: (id) => finish(id) }

      this.queue.push(entry)
      this.refresh()
    })
  }

  private buildSnapshot(): DialogState {
    return {
      mode: this.mode,
      current: this.queue[0]?.dialog ?? null,
    }
  }

  private refresh(): void {
    this.snapshot = this.buildSnapshot()
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }
}
