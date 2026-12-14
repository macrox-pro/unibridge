import type { BackButtonFeature, BackConfig, BackState, ControlHandle, ControlMode, Unsubscribe } from '../types'

interface StackEntry {
  config: BackConfig
}

/**
 * LIFO controller for `backButton`.
 * Only the top entry with `visible !== false` drives the native feature or fallback snapshot.
 */
export class BackButtonController {
  private mode: ControlMode = 'pending'
  private feature: BackButtonFeature | undefined
  private readonly stack: StackEntry[] = []
  private readonly listeners = new Set<() => void>()
  private slotCount = 0
  private clickOff: Unsubscribe | undefined
  private snapshot: BackState
  private disposed = false

  constructor() {
    this.snapshot = this.buildSnapshot()
  }

  setMode(mode: ControlMode): void {
    if (this.disposed || this.mode === mode) return
    this.mode = mode
    this.sync()
  }

  setFeature(feature: BackButtonFeature | undefined): void {
    if (this.disposed) return
    if (this.clickOff) {
      this.clickOff()
      this.clickOff = undefined
    }
    if (this.feature && this.mode === 'native') this.feature.hide()
    this.feature = feature
    if (feature && this.mode === 'native') {
      this.bindClick(feature)
    }
    this.sync()
  }

  acquire(config: BackConfig): ControlHandle<BackConfig> {
    if (this.disposed) {
      return { update() {}, release() {} }
    }
    const entry: StackEntry = { config }
    this.stack.push(entry)
    this.sync()
    let released = false
    return {
      update: (next) => {
        if (released || this.disposed) return
        entry.config = next
        this.sync()
      },
      release: () => {
        if (released || this.disposed) return
        released = true
        const index = this.stack.indexOf(entry)
        if (index >= 0) this.stack.splice(index, 1)
        this.sync()
      },
    }
  }

  getSnapshot(): BackState {
    return this.snapshot
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  registerSlot(): Unsubscribe {
    this.slotCount += 1
    this.snapshot = this.buildSnapshot()
    this.emit()
    return () => {
      this.slotCount = Math.max(0, this.slotCount - 1)
      this.snapshot = this.buildSnapshot()
      this.emit()
    }
  }

  hasActiveSlot(): boolean {
    return this.slotCount > 0
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.clickOff?.()
    this.clickOff = undefined
    if (this.feature && this.mode === 'native') this.feature.hide()
    this.stack.length = 0
    this.listeners.clear()
    this.slotCount = 0
    this.feature = undefined
    this.mode = 'pending'
    this.snapshot = this.buildSnapshot()
  }

  private bindClick(feature: BackButtonFeature): void {
    this.clickOff = feature.onClick(() => {
      const top = this.topVisible()
      if (!top) return
      top.config.onClick()
    })
  }

  private topVisible(): StackEntry | undefined {
    for (let i = this.stack.length - 1; i >= 0; i -= 1) {
      const entry = this.stack[i]
      if (entry && entry.config.visible !== false) return entry
    }
    return undefined
  }

  private buildSnapshot(): BackState {
    const top = this.topVisible()
    const press = (): void => {
      const current = this.topVisible()
      if (!current || current.config.visible === false) return
      current.config.onClick()
    }
    return {
      mode: this.mode,
      visible: top !== undefined,
      press,
    }
  }

  private sync(): void {
    const next = this.buildSnapshot()
    this.snapshot = next
    if (this.mode === 'native' && this.feature) {
      if (!this.clickOff) this.bindClick(this.feature)
      if (next.visible) this.feature.show()
      else this.feature.hide()
    }
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }
}
