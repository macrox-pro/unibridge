import { createBridge, definePlatform, type Bridge, type CreateBridgeOptions } from '../bridge'
import { createFullscreenStore } from '../fullscreen'
import { createStorage } from '../storage'
import type {
  AdapterSession,
  ButtonDriver,
  ButtonState,
  ColorScheme,
  ControlDrivers,
  FeatureMap,
  FullscreenFeature,
  FullscreenSnapshot,
  Insets,
  LaunchInfo,
  PlatformAdapter,
  PlatformId,
  SafeAreaLayers,
  ThemeColors,
  Unsubscribe,
  ViewportFeature,
  ViewportSnapshot,
} from '../types'
import { createViewportStore } from '../viewport'

/**
 * Bundle-check marker. Playground production builds include it so the host preview
 * switcher can simulate Telegram, VK, OK, MAX, and the browser. The playground
 * never activates that preview inside a real mini-app WebView.
 * unibridge-mock-host-marker
 */
export const MOCK_HOST_MARKER = 'unibridge-mock-host-marker'

export type MockPlatformId = PlatformId | 'browser'

/** Raw mock host handle with the typed event helpers available on this identity. */
export interface MockNative {
  mock: true
  marker: string
  /** Publishes a mock host fullscreen reading on hosts with a mock host source. */
  publishFullscreen?: (value: FullscreenSnapshot | undefined) => void
}

export interface MockBridgeOptions {
  platform: MockPlatformId
  /** For `platform: 'vk'`: `ok` sets `launch.extras.vk.client = 'ok'` and omits `location`. */
  host?: 'vk' | 'ok'
  launch?: Partial<LaunchInfo>
  colorScheme?: ColorScheme
  /** Optional host palette for theme.colors(); omit for hosts without colors. */
  themeColors?: ThemeColors
  safeArea?: SafeAreaLayers
  /** Deterministic initial viewport fixture; defaults to `{ width: 390, height: 844 }`. */
  viewport?: ViewportSnapshot
  /** Deterministic initial host fullscreen fixture on Telegram and VK. */
  fullscreen?: FullscreenSnapshot
  /** Extra / override feature entries merged into the mock FeatureMap. */
  features?: Partial<FeatureMap>
  /** Forwarded to `createBridge` (env, sdkUrls, fullscreen). */
  bridge?: Omit<CreateBridgeOptions, 'platforms' | 'force' | 'fallback'>
}

function memoryStorage(): FeatureMap['storage'] {
  const map = new Map<string, string>()
  return createStorage(
    {},
    {
      get: async (key) => map.get(key) ?? null,
      set: async (key, value) => {
        map.set(key, value)
      },
      remove: async (key) => {
        map.delete(key)
      },
    },
  )
}

function buttonDriver(): ButtonDriver & { last?: ButtonState; click?: () => void } {
  const driver: ButtonDriver & { last?: ButtonState; click?: () => void } = {
    sync(state) {
      driver.last = state
    },
    hide() {
      driver.last = undefined
    },
    onClick(handler) {
      driver.click = handler
      return () => {
        if (driver.click === handler) driver.click = undefined
      }
    },
  }
  return driver
}

function backFeature(): FeatureMap['backButton'] & { press?: () => void } {
  const feature: FeatureMap['backButton'] & { press?: () => void } = {
    show() {},
    hide() {},
    onClick(handler) {
      feature.press = handler
      return () => {
        if (feature.press === handler) feature.press = undefined
      }
    },
  }
  return feature
}

function themeFeature(scheme: ColorScheme, colors?: ThemeColors): FeatureMap['theme'] {
  const listeners = new Set<(value: ColorScheme) => void>()
  let current = scheme
  const palette = colors ? Object.freeze({ ...colors }) : undefined
  return {
    colorScheme: () => current,
    colors: () => palette,
    subscribe(handler) {
      listeners.add(handler)
      return () => listeners.delete(handler)
    },
  }
}

function safeAreaFeature(layers: SafeAreaLayers): FeatureMap['safeArea'] {
  const listeners = new Set<(value: SafeAreaLayers | undefined) => void>()
  let current: SafeAreaLayers | undefined = layers
  return {
    get: () => current,
    subscribe(handler) {
      listeners.add(handler)
      return () => listeners.delete(handler)
    },
  }
}

export interface MockViewportFeature extends ViewportFeature {
  /** Deterministic test/preview event: publishes a new snapshot to subscribers. */
  publish(value: ViewportSnapshot | undefined): void
}

function viewportFeature(initial: ViewportSnapshot): MockViewportFeature {
  const store = createViewportStore(initial)
  return {
    get: store.feature.get,
    subscribe: store.feature.subscribe,
    publish(value) {
      store.set(value)
    },
  }
}

function fullscreenFeature(
  initial: FullscreenSnapshot,
  controllable: boolean,
): {
  feature: FullscreenFeature
  publish: (value: FullscreenSnapshot | undefined) => void
} {
  const store = createFullscreenStore(initial)
  const feature: FullscreenFeature = {
    ...store.feature,
    ...(controllable
      ? {
          async request() {
            store.set({ fullscreen: true, scope: initial.scope })
          },
          async exit() {
            store.set({ fullscreen: false, scope: initial.scope })
          },
        }
      : {}),
  }
  return {
    feature,
    publish(value) {
      store.set(value)
    },
  }
}

function baseLifecycle(): FeatureMap['lifecycle'] {
  return { ready: () => {}, close: () => {} }
}

function baseLinks(): FeatureMap['links'] {
  return { openLink: () => {} }
}

function buildSession(options: MockBridgeOptions): AdapterSession {
  const platform = options.platform
  const launch: LaunchInfo = {
    platform: platform === 'browser' ? 'browser' : platform,
    os: 'web',
    ...(platform === 'browser' ? {} : { user: { id: 'mock-user', firstName: 'Mock' }, startParam: 'mock' }),
    locale: 'en',
    signedPayload:
      platform === 'telegram'
        ? { kind: 'telegram-init-data', raw: 'mock' }
        : platform === 'max'
          ? { kind: 'max-init-data', raw: 'mock' }
          : platform === 'vk'
            ? { kind: 'vk-launch-params', raw: 'mock' }
            : undefined,
    extras:
      platform === 'vk'
        ? { vk: { client: options.host ?? 'vk', appId: '1', platform: 'web' } }
        : platform === 'telegram'
          ? { telegram: {} }
          : platform === 'max'
            ? { max: {} }
            : undefined,
    ...options.launch,
  }

  const features: Partial<FeatureMap> = {
    lifecycle: baseLifecycle(),
    links: baseLinks(),
    theme: themeFeature(options.colorScheme ?? 'light', options.themeColors),
    viewport: viewportFeature(options.viewport ?? { width: 390, height: 844 }),
  }

  const drivers: ControlDrivers = {}
  let publishFullscreen: MockNative['publishFullscreen']

  if (platform === 'telegram') {
    const fullscreen = fullscreenFeature(options.fullscreen ?? { fullscreen: false, scope: 'host-shell' }, true)
    features.fullscreen = fullscreen.feature
    publishFullscreen = fullscreen.publish
    features.backButton = backFeature()
    features.dialog = {
      alert: async () => {},
      confirm: async () => true,
      show: async () => 'ok',
    }
    features.haptics = { impact: () => {}, notification: () => {}, selection: () => {} }
    features.closingConfirmation = { set: () => {} }
    features.storage = memoryStorage()
    features.cloudStorage = memoryStorage()
    features.secureStorage = memoryStorage()
    features.location = { get: async () => ({ lat: 1, lng: 2, accuracy: 3 }) }
    // Telegram delivers the number to the bot; the adapter resolves `{}`.
    features.phone = { request: async () => ({}) }
    features.qr = { scan: async () => 'mock-qr' }
    features.safeArea =
      options.safeArea != null
        ? safeAreaFeature(options.safeArea)
        : safeAreaFeature({
            device: { top: 44, right: 0, bottom: 34, left: 0 },
            content: { top: 0, right: 0, bottom: 0, left: 0 },
          })
    drivers.mainButton = buttonDriver()
    drivers.secondaryButton = buttonDriver()
  } else if (platform === 'max') {
    features.backButton = backFeature()
    features.share = { share: async () => {} }
    features.haptics = { impact: () => {}, notification: () => {}, selection: () => {} }
    features.closingConfirmation = { set: () => {} }
    features.storage = memoryStorage()
    features.secureStorage = memoryStorage()
  } else if (platform === 'vk') {
    features.share = { share: async () => {} }
    features.haptics = { impact: () => {}, notification: () => {}, selection: () => {} }
    features.qr = { scan: async () => 'mock-qr' }
    if ((options.host ?? 'vk') !== 'ok') {
      const fullscreen = fullscreenFeature(options.fullscreen ?? { fullscreen: false, scope: 'host-placement' }, false)
      features.fullscreen = fullscreen.feature
      publishFullscreen = fullscreen.publish
      features.location = { get: async () => ({ lat: 55.75, lng: 37.62 }) }
      features.cloudStorage = memoryStorage()
      features.phone = { request: async () => ({ phone: '+10000000000' }) }
    }
    features.safeArea =
      options.safeArea != null
        ? safeAreaFeature(options.safeArea)
        : safeAreaFeature({
            device: { top: 20, right: 0, bottom: 0, left: 0 },
            content: { top: 0, right: 0, bottom: 0, left: 0 },
          })
  } else {
    // browser
    features.storage = memoryStorage()
    features.location = { get: async () => ({ lat: 0, lng: 0 }) }
  }

  Object.assign(features, options.features)

  const native: MockNative = {
    mock: true,
    marker: MOCK_HOST_MARKER,
    ...(publishFullscreen ? { publishFullscreen } : {}),
  }
  return {
    launch,
    features,
    drivers: Object.keys(drivers).length > 0 ? drivers : undefined,
    native,
  }
}

/**
 * Creates a bridge backed by an in-memory mock host.
 * Must go through `createBridge` so `createControls` can read the session WeakMap.
 */
export function createMockBridge(options: MockBridgeOptions): Bridge {
  void MOCK_HOST_MARKER
  const platformId = options.platform
  const adapter: PlatformAdapter = {
    id: platformId === 'browser' ? 'browser' : platformId,
    async connect() {
      return buildSession(options)
    },
  }
  const definition = definePlatform({
    id: adapter.id,
    detect: () => true,
    load: async () => adapter,
  })
  return createBridge({
    ...options.bridge,
    platforms: [definition],
    force: adapter.id,
    fallback: false,
  })
}

export type { Insets, Unsubscribe }
