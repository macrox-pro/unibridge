import type { Bridge } from '../bridge'
import { getBridgeDrivers, getBridgeSession } from '../bridge'
import type {
  BackConfig,
  BackState,
  ButtonConfig,
  ButtonState,
  ControlHandle,
  ControlMode,
  ControlName,
  ControlsOptions,
  ControlStateMap,
  DialogFeature,
  DialogRequest,
  DialogState,
  Unsubscribe,
} from '../types'
import { BackButtonController } from './back-controller'
import { ButtonController } from './button-controller'
import { DialogController } from './dialog-controller'

export interface ControlApi<TConfig, TState> {
  acquire(config: TConfig): ControlHandle<TConfig>
  getSnapshot(): TState
  subscribe(listener: () => void): Unsubscribe
  registerSlot(): Unsubscribe
  hasActiveSlot(): boolean
}

export interface DialogControlApi {
  alert(message: string): Promise<void>
  confirm(message: string): Promise<boolean>
  show(request: DialogRequest): Promise<string | null>
  getSnapshot(): DialogState
  subscribe(listener: () => void): Unsubscribe
  registerSlot(): Unsubscribe
  registerRenderer(): Unsubscribe
  hasActiveSlot(): boolean
  hasRenderer(): boolean
}

export interface Controls {
  readonly backButton: ControlApi<BackConfig, BackState>
  readonly mainButton: ControlApi<ButtonConfig, ButtonState>
  readonly secondaryButton: ControlApi<ButtonConfig, ButtonState>
  readonly dialog: DialogControlApi
  getSnapshot<K extends ControlName>(name: K): ControlStateMap[K]
  subscribe(name: ControlName, listener: () => void): Unsubscribe
  /** Re-reads bridge status/session and updates controller modes (also called on bridge subscribe). */
  attach(): void
  /** Drops the bridge subscription without wiping controller stacks or dialog queues. */
  detach(): void
  dispose(): void
}

function resolveMode(
  status: string,
  platform: string | undefined,
  hasNative: boolean,
  options: ControlsOptions,
): ControlMode {
  if (status === 'idle' || status === 'connecting') {
    if (options.eagerFallback === true && platform === 'browser') return 'fallback'
    return 'pending'
  }
  if (status === 'error') {
    return options.fallbackOnError === true ? 'fallback' : 'pending'
  }
  if (status === 'ready') {
    return hasNative ? 'native' : 'fallback'
  }
  return 'pending'
}

/**
 * Framework-free host-control stores for `backButton`, `mainButton`,
 * `secondaryButton`, and `dialog`. Tree-shakable when unused.
 */
export function createControls(bridge: Bridge, options: ControlsOptions = {}): Controls {
  const back = new BackButtonController()
  const main = new ButtonController()
  const secondary = new ButtonController()
  const dialog = new DialogController()

  let disposed = false
  let bridgeOff: Unsubscribe | undefined

  function refresh(): void {
    if (disposed) return
    const state = bridge.getState()
    const session = getBridgeSession(bridge)
    const drivers = getBridgeDrivers(bridge)

    const backNative = session?.features.backButton !== undefined
    const dialogNative = session?.features.dialog !== undefined
    const mainNative = drivers?.mainButton !== undefined
    const secondaryNative = drivers?.secondaryButton !== undefined

    const backMode = resolveMode(state.status, state.platform, backNative, options)
    const mainMode = resolveMode(state.status, state.platform, mainNative, options)
    const secondaryMode = resolveMode(state.status, state.platform, secondaryNative, options)
    const dialogMode = resolveMode(state.status, state.platform, dialogNative, options)

    back.setFeature(backMode === 'native' ? session?.features.backButton : undefined)
    back.setMode(backMode)

    main.setDriver(mainMode === 'native' ? drivers?.mainButton : undefined)
    main.setMode(mainMode)

    secondary.setDriver(secondaryMode === 'native' ? drivers?.secondaryButton : undefined)
    secondary.setMode(secondaryMode)

    dialog.setFeature(dialogMode === 'native' ? (session?.features.dialog as DialogFeature | undefined) : undefined)
    dialog.setMode(dialogMode)
  }

  function attach(): void {
    if (disposed) return
    if (!bridgeOff) {
      bridgeOff = bridge.subscribe(() => refresh())
    }
    refresh()
  }

  function detach(): void {
    bridgeOff?.()
    bridgeOff = undefined
  }

  attach()

  const controls: Controls = {
    backButton: {
      acquire: (config) => back.acquire(config),
      getSnapshot: () => back.getSnapshot(),
      subscribe: (listener) => back.subscribe(listener),
      registerSlot: () => back.registerSlot(),
      hasActiveSlot: () => back.hasActiveSlot(),
    },
    mainButton: {
      acquire: (config) => main.acquire(config),
      getSnapshot: () => main.getSnapshot(),
      subscribe: (listener) => main.subscribe(listener),
      registerSlot: () => main.registerSlot(),
      hasActiveSlot: () => main.hasActiveSlot(),
    },
    secondaryButton: {
      acquire: (config) => secondary.acquire(config),
      getSnapshot: () => secondary.getSnapshot(),
      subscribe: (listener) => secondary.subscribe(listener),
      registerSlot: () => secondary.registerSlot(),
      hasActiveSlot: () => secondary.hasActiveSlot(),
    },
    dialog: {
      alert: (message) => dialog.alert(message),
      confirm: (message) => dialog.confirm(message),
      show: (request) => dialog.show(request),
      getSnapshot: () => dialog.getSnapshot(),
      subscribe: (listener) => dialog.subscribe(listener),
      registerSlot: () => dialog.registerSlot(),
      registerRenderer: () => dialog.registerRenderer(),
      hasActiveSlot: () => dialog.hasActiveSlot(),
      hasRenderer: () => dialog.hasRenderer(),
    },
    getSnapshot(name) {
      switch (name) {
        case 'backButton':
          return back.getSnapshot() as ControlStateMap[typeof name]
        case 'mainButton':
          return main.getSnapshot() as ControlStateMap[typeof name]
        case 'secondaryButton':
          return secondary.getSnapshot() as ControlStateMap[typeof name]
        case 'dialog':
          return dialog.getSnapshot() as ControlStateMap[typeof name]
      }
    },
    subscribe(name, listener) {
      switch (name) {
        case 'backButton':
          return back.subscribe(listener)
        case 'mainButton':
          return main.subscribe(listener)
        case 'secondaryButton':
          return secondary.subscribe(listener)
        case 'dialog':
          return dialog.subscribe(listener)
      }
    },
    attach,
    detach,
    dispose() {
      if (disposed) return
      disposed = true
      detach()
      back.dispose()
      main.dispose()
      secondary.dispose()
      dialog.dispose()
    },
  }

  return controls
}
