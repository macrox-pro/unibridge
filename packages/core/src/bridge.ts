import { createEnvironment } from './environment'
import { UnibridgeError } from './errors'
import { composeFullscreenSession } from './fullscreen'
import { browserAdapter } from './platforms/browser'
import { getBuiltinPlatforms } from './platforms/index'
import type {
  AdapterContext,
  AdapterSession,
  AnyPlatformId,
  BridgeTimeouts,
  ControlDrivers,
  Environment,
  FeatureMap,
  FeatureName,
  FullscreenOptions,
  LaunchInfo,
  NativeMap,
  PlatformAdapter,
  PlatformDefinition,
  SdkUrls,
  Unsubscribe,
} from './types'

/** Internal session lookup for `createControls` (not part of the public Bridge API). */
const sessionByBridge = new WeakMap<object, () => AdapterSession | undefined>()

/** Reads the current adapter session for a bridge created by `createBridge`. */
export function getBridgeSession(bridge: object): AdapterSession | undefined {
  return sessionByBridge.get(bridge)?.()
}

/** Convenience helper used by `createControls` to read native button drivers. */
export function getBridgeDrivers(bridge: object): ControlDrivers | undefined {
  return getBridgeSession(bridge)?.drivers
}

export type BridgeStatus = 'idle' | 'connecting' | 'ready' | 'error'

/** Immutable snapshot. A new object is created on every change (React-friendly). */
export interface BridgeState {
  status: BridgeStatus
  /** Detected platform id; available as soon as `createBridge` returns. */
  platform: AnyPlatformId | undefined
  launch: LaunchInfo | undefined
  error: UnibridgeError | undefined
}

export interface CreateBridgeOptions {
  /** Platforms to detect, in priority order. Defaults to the built-in platforms of this build. */
  platforms?: readonly PlatformDefinition[]
  /** Use the browser adapter when no platform is detected. Default `true`. */
  fallback?: boolean
  /** Skip detection and use this platform id (must exist in `platforms`). */
  force?: AnyPlatformId
  /** Override SDK script URLs; `false` means the page already loads the SDK. */
  sdkUrls?: SdkUrls
  /**
   * Fullscreen state sources. Omit for host-first with browser fallback;
   * `false` removes the `fullscreen` feature.
   */
  fullscreen?: false | FullscreenOptions
  /**
   * Upper bounds for waits that depend on the host. Omitted fields use the defaults
   * (`sdkLoadMs` 15000, `fullscreenTransitionMs` 10000); invalid values throw
   * `invalid_argument` here, before any host call.
   */
  timeouts?: BridgeTimeouts
  /** Custom environment, mainly for tests. */
  env?: Environment
}

export interface Bridge {
  /** Detected platform id, or `undefined` when none matched and `fallback` is off. */
  readonly platform: AnyPlatformId | undefined
  getState(): BridgeState
  subscribe(listener: () => void): Unsubscribe
  /**
   * Connects while no attempt is in flight; concurrent calls share one attempt. A failed
   * attempt clears itself, so a later call retries. After `dispose()` the pending promise
   * rejects `not_connected` and a later call starts fresh.
   */
  connect(): Promise<LaunchInfo>
  /** Launch data. Throws `not_connected` before `connect()` resolves. */
  readonly launch: LaunchInfo
  supports(feature: FeatureName): boolean
  /** The feature, or `undefined` when the platform lacks it. */
  feature<K extends FeatureName>(name: K): FeatureMap[K] | undefined
  /** The feature, or throws `unsupported_feature`. */
  require<K extends FeatureName>(name: K): FeatureMap[K]
  /** The raw platform SDK object, for anything the universal API does not cover. */
  native<T = unknown>(): T
  /**
   * Typed raw SDK for a specific platform. Throws `platform_unavailable` when the
   * connected platform does not match `id`.
   */
  nativeOf<K extends keyof NativeMap>(id: K): NativeMap[K]
  /**
   * Drops the session, aborts an in-flight `connect()` (its promise rejects
   * `not_connected`, a session arriving late is disposed), and notifies subscribers with
   * the `idle` snapshot. Subscriptions stay; `connect()` can start again.
   */
  dispose(): void
}

const NOT_CONNECTED = 'The bridge is not connected yet; await bridge.connect() first'
const DISPOSED = 'The bridge was disposed while connecting; call connect() again'
const DEFAULT_TIMEOUTS: Required<BridgeTimeouts> = { sdkLoadMs: 15_000, fullscreenTransitionMs: 10_000 }
/** Largest delay `setTimeout` accepts; bigger values overflow and fire immediately in browsers. */
const MAX_TIMEOUT_MS = 2_147_483_647

export function definePlatform(definition: PlatformDefinition): PlatformDefinition {
  return definition
}

export function createBridge(options: CreateBridgeOptions = {}): Bridge {
  const env = options.env ?? createEnvironment()
  const platforms = options.platforms ?? getBuiltinPlatforms()
  const fallback = options.fallback ?? true
  const timeout = (name: keyof BridgeTimeouts): number => {
    const value = options.timeouts?.[name]
    if (value === undefined) return DEFAULT_TIMEOUTS[name]
    if (!Number.isFinite(value) || value <= 0 || value > MAX_TIMEOUT_MS) {
      throw new UnibridgeError(
        'invalid_argument',
        `timeouts.${name} must be a finite number of milliseconds above 0 and up to ${MAX_TIMEOUT_MS}`,
      )
    }
    return value
  }
  const context: AdapterContext = {
    env,
    sdkUrls: options.sdkUrls ?? {},
    timeouts: { sdkLoadMs: timeout('sdkLoadMs'), fullscreenTransitionMs: timeout('fullscreenTransitionMs') },
  }

  const definition = options.force
    ? platforms.find((candidate) => candidate.id === options.force)
    : platforms.find((candidate) => candidate.detect(env))

  // An explicit `force` never falls through to the browser fallback.
  const platformId: AnyPlatformId | undefined = definition?.id ?? (options.force || !fallback ? undefined : 'browser')

  let state: BridgeState = {
    status: 'idle',
    platform: platformId,
    launch: undefined,
    error: undefined,
  }
  let session: AdapterSession | undefined
  let connecting: Promise<LaunchInfo> | undefined
  /** Bumped by `dispose()`; an in-flight attempt whose generation is stale gives up. */
  let generation = 0
  /** Aborts the in-flight attempt when `dispose()` wins the race against the adapter. */
  let cancelConnect: ((cause: UnibridgeError) => void) | undefined
  const listeners = new Set<() => void>()

  function setState(patch: Partial<BridgeState>): void {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  async function resolveAdapter(): Promise<PlatformAdapter> {
    if (definition) return definition.load()
    if (!options.force && fallback) return browserAdapter
    throw new UnibridgeError(
      'platform_not_detected',
      options.force
        ? `Platform "${options.force}" is not registered (or not included in this build)`
        : 'No mini-app platform was detected',
    )
  }

  async function run(): Promise<LaunchInfo> {
    const gen = generation
    setState({ status: 'connecting', error: undefined })
    try {
      const adapter = await resolveAdapter()
      const next = await adapter.connect(context)
      if (gen !== generation) {
        // Superseded by dispose() (or a newer attempt): never adopt this session.
        next.dispose?.()
        throw new UnibridgeError('not_connected', DISPOSED)
      }
      session = composeFullscreenSession(next, env, options.fullscreen)
      setState({ status: 'ready', launch: session.launch, platform: session.launch.platform })
      return session.launch
    } catch (cause) {
      if (gen !== generation) {
        // A stale attempt must not paint state or clear a newer attempt.
        throw new UnibridgeError('not_connected', DISPOSED)
      }
      const error =
        cause instanceof UnibridgeError
          ? cause
          : new UnibridgeError('platform_unavailable', 'Failed to connect to the platform', { cause })
      connecting = undefined // Let a later connect() retry.
      setState({ status: 'error', error })
      throw error
    }
  }

  function requireSession(): AdapterSession {
    if (!session) throw new UnibridgeError('not_connected', NOT_CONNECTED)
    return session
  }

  const bridge: Bridge = {
    get platform() {
      return state.platform
    },
    get launch() {
      return requireSession().launch
    },
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    connect() {
      if (connecting) return connecting
      const { cancelled, cancel } = cancelSource()
      cancelConnect = cancel
      const attempt = run()
      void attempt.catch(() => {}) // Rejections surface through the race; dispose() may win first.
      connecting = Promise.race([attempt, cancelled])
      return connecting
    },
    supports: (name) => session?.features[name] !== undefined,
    feature: (name) => session?.features[name] as FeatureMap[typeof name] | undefined,
    require(name) {
      const found = requireSession().features[name]
      if (found === undefined) {
        throw new UnibridgeError(
          'unsupported_feature',
          `"${name}" is not supported on ${state.platform ?? 'this platform'}`,
        )
      }
      return found as FeatureMap[typeof name]
    },
    native: <T>() => requireSession().native as T,
    nativeOf(id) {
      const current = requireSession()
      if (state.platform !== id) {
        throw new UnibridgeError(
          'platform_unavailable',
          `nativeOf("${String(id)}") called while connected to "${state.platform ?? 'none'}"`,
        )
      }
      return current.native as NativeMap[typeof id]
    },
    dispose() {
      generation += 1
      cancelConnect?.(new UnibridgeError('not_connected', DISPOSED))
      cancelConnect = undefined
      session?.dispose?.()
      session = undefined
      connecting = undefined
      setState({ status: 'idle', platform: platformId, launch: undefined, error: undefined })
    },
  }
  sessionByBridge.set(bridge, () => session)
  return bridge
}

/** A promise that only ever rejects; `dispose()` uses it to abort an in-flight attempt. */
function cancelSource(): { cancelled: Promise<never>; cancel(cause: UnibridgeError): void } {
  // The executor assigns `reject` synchronously, before `cancelSource` returns.
  let reject: ((cause: UnibridgeError) => void) | undefined
  const cancelled = new Promise<never>((_resolve, rej) => {
    reject = rej
  })
  return { cancelled, cancel: (cause) => reject?.(cause) }
}
