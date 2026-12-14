import { createEnvironment } from './environment'
import { UnibridgeError } from './errors'
import { browserAdapter } from './platforms/browser'
import { getBuiltinPlatforms } from './platforms/index'
import type {
  AdapterContext,
  AdapterSession,
  AnyPlatformId,
  ControlDrivers,
  Environment,
  FeatureMap,
  FeatureName,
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
  /** Custom environment, mainly for tests. */
  env?: Environment
}

export interface Bridge {
  /** Detected platform id, or `undefined` when none matched and `fallback` is off. */
  readonly platform: AnyPlatformId | undefined
  getState(): BridgeState
  subscribe(listener: () => void): Unsubscribe
  /** Connects once; later calls return the same promise. */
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
  dispose(): void
}

const NOT_CONNECTED = 'The bridge is not connected yet; await bridge.connect() first'

export function definePlatform(definition: PlatformDefinition): PlatformDefinition {
  return definition
}

export function createBridge(options: CreateBridgeOptions = {}): Bridge {
  const env = options.env ?? createEnvironment()
  const platforms = options.platforms ?? getBuiltinPlatforms()
  const fallback = options.fallback ?? true
  const context: AdapterContext = { env, sdkUrls: options.sdkUrls ?? {} }

  const definition = options.force
    ? platforms.find((candidate) => candidate.id === options.force)
    : platforms.find((candidate) => candidate.detect(env))

  const platformId: AnyPlatformId | undefined = definition?.id ?? (fallback ? 'browser' : undefined)

  let state: BridgeState = {
    status: 'idle',
    platform: platformId,
    launch: undefined,
    error: undefined,
  }
  let session: AdapterSession | undefined
  let connecting: Promise<LaunchInfo> | undefined
  const listeners = new Set<() => void>()

  function setState(patch: Partial<BridgeState>): void {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  async function resolveAdapter(): Promise<PlatformAdapter> {
    if (definition) return definition.load()
    if (fallback) return browserAdapter
    throw new UnibridgeError(
      'platform_not_detected',
      options.force
        ? `Platform "${options.force}" is not registered (or not included in this build)`
        : 'No mini-app platform was detected',
    )
  }

  async function run(): Promise<LaunchInfo> {
    setState({ status: 'connecting', error: undefined })
    try {
      const adapter = await resolveAdapter()
      session = await adapter.connect(context)
      setState({ status: 'ready', launch: session.launch, platform: session.launch.platform })
      return session.launch
    } catch (cause) {
      const error =
        cause instanceof UnibridgeError
          ? cause
          : new UnibridgeError('platform_unavailable', 'Failed to connect to the platform', { cause })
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
      connecting ??= run()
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
      session?.dispose?.()
      session = undefined
      connecting = undefined
      listeners.clear()
      state = { status: 'idle', platform: platformId, launch: undefined, error: undefined }
    },
  }
  sessionByBridge.set(bridge, () => session)
  return bridge
}
