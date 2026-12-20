import type { ButtonConfig, ButtonDriver, ButtonState, ControlHandle, ControlMode, Unsubscribe } from '../types'

interface StackEntry {
  config: ButtonConfig
}

const EMPTY_TEXT = ''

/**
 * LIFO controller for `mainButton` / `secondaryButton`.
 * Only the top entry with `visible !== false` drives the native driver or fallback snapshot.
 */
export class ButtonController {
  private mode: ControlMode = 'pending'
  private driver: ButtonDriver | undefined
  private readonly stack: StackEntry[] = []
  private readonly listeners = new Set<() => void>()
  private slotCount = 0
  private clickOff: Unsubscribe | undefined
  private snapshot: ButtonState
  private disposed = false

  constructor() {
    this.snapshot = this.buildSnapshot()
  }

  setMode(mode: ControlMode): void {
    if (this.disposed || this.mode === mode) return
    this.mode = mode
    this.sync()
  }

  setDriver(driver: ButtonDriver | undefined): void {
    if (this.disposed || this.driver === driver) return
    if (this.clickOff) {
      this.clickOff()
      this.clickOff = undefined
    }
    if (this.driver && this.mode === 'native') this.driver.hide()
    this.driver = driver
    if (driver && this.mode === 'native') {
      this.bindClick(driver)
    }
    this.sync()
  }

  acquire(config: ButtonConfig): ControlHandle<ButtonConfig> {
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

  getSnapshot(): ButtonState {
    return this.snapshot
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  registerSlot(): Unsubscribe {
    this.slotCount += 1
    // New snapshot reference so useSyncExternalStore subscribers re-render for hasActiveSlot().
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
    if (this.driver && this.mode === 'native') this.driver.hide()
    this.stack.length = 0
    this.listeners.clear()
    this.slotCount = 0
    this.driver = undefined
    this.mode = 'pending'
    this.snapshot = this.buildSnapshot()
  }

  private bindClick(driver: ButtonDriver): void {
    this.clickOff = driver.onClick(() => {
      const top = this.topVisible()
      if (!top) return
      const { config } = top
      if (config.disabled || config.loading || config.visible === false) return
      config.onClick()
    })
  }

  private topVisible(): StackEntry | undefined {
    for (let i = this.stack.length - 1; i >= 0; i -= 1) {
      const entry = this.stack[i]
      if (entry && entry.config.visible !== false) return entry
    }
    return undefined
  }

  private buildSnapshot(): ButtonState {
    const top = this.topVisible()
    const press = (): void => {
      const current = this.topVisible()
      if (!current) return
      const { config } = current
      if (config.visible === false || config.disabled || config.loading) return
      config.onClick()
    }
    if (!top) {
      return {
        mode: this.mode,
        visible: false,
        text: EMPTY_TEXT,
        disabled: false,
        loading: false,
        press,
      }
    }
    const { config } = top
    return {
      mode: this.mode,
      visible: true,
      text: config.text,
      disabled: config.disabled === true,
      loading: config.loading === true,
      color: config.color,
      textColor: config.textColor,
      position: config.position,
      press,
    }
  }

  private sync(): void {
    const next = this.buildSnapshot()
    this.snapshot = next
    if (this.mode === 'native' && this.driver) {
      if (!this.clickOff) this.bindClick(this.driver)
      if (next.visible) this.driver.sync(next)
      else this.driver.hide()
    }
    this.emit()
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }
}
