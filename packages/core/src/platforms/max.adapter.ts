import { UnibridgeError } from '../errors'
import { normalizeShare } from '../share'
import { createStorage } from '../storage'
import type {
  AdapterSession,
  Environment,
  FeatureMap,
  ImpactStyle,
  LaunchInfo,
  OperatingSystem,
  PhoneResult,
  PlatformAdapter,
  QrFeature,
} from '../types'
import {
  createMediaQueryTheme,
  ensureSdk,
  fireAndForget,
  mapWebAppUser,
  readChatExtras,
  wrapBackButton,
} from '../utils'
import type { RawWebAppUser } from '../utils'
import { createViewportStore, isValidViewportDimension } from '../viewport'

export const MAX_SDK_URL = 'https://st.max.ru/js/max-web-app.js'

/** The subset of `window.WebApp` (MAX Bridge) used by the adapter. */
export interface MaxWebApp {
  initData: string | null
  initDataUnsafe: {
    start_param?: string
    chat_type?: string
    chat_instance?: string
    user?: RawWebAppUser
  }
  platform: string | null
  version: string | null
  ready(): void
  close(): void
  openLink(url: string): void
  getViewportSize?(): Promise<{ width: string; height: string }>
  enableClosingConfirmation(): void
  disableClosingConfirmation(): void
  requestContact(): Promise<Record<string, unknown>>
  openCodeReader(fileSelect?: boolean): Promise<{ value?: string }>
  shareContent(params: { text?: string; link?: string }): Promise<{ status: 'shared' | 'cancelled' }>
  HapticFeedback: {
    impactOccurred(style: ImpactStyle, disableVibrationFallback?: boolean): Promise<unknown>
    notificationOccurred(type: 'success' | 'warning' | 'error', disableVibrationFallback?: boolean): Promise<unknown>
    selectionChanged(disableVibrationFallback?: boolean): Promise<unknown>
  }
  BackButton: {
    show(): void
    hide(): void
    onClick(handler: () => void): void
    offClick(handler: () => void): void
  }
  DeviceStorage: PromiseStorageApi
  SecureStorage: PromiseStorageApi
}

interface PromiseStorageApi {
  setItem(key: string, value: string): Promise<unknown>
  getItem(key: string): Promise<{ value?: string | null } | null>
  removeItem(key: string): Promise<unknown>
}

function mapOs(platform: string | null): OperatingSystem {
  return platform === 'ios' || platform === 'android' || platform === 'desktop' || platform === 'web'
    ? platform
    : 'unknown'
}

function getWebApp(env: Environment): MaxWebApp | undefined {
  return (env.window as unknown as { WebApp?: MaxWebApp } | undefined)?.WebApp
}

function maxFailure(error: unknown, declinedMessage: string, failedMessage: string): UnibridgeError {
  if (error instanceof UnibridgeError) return error
  const code = (error as { error?: { code?: string } } | undefined)?.error?.code ?? ''
  return code.includes('refused')
    ? new UnibridgeError('user_declined', declinedMessage, { cause: error })
    : new UnibridgeError('request_failed', failedMessage, { cause: error })
}

function wrapPromiseStorage(api: PromiseStorageApi) {
  return {
    get: async (key: string) => (await api.getItem(key))?.value ?? null,
    set: async (key: string, value: string) => void (await api.setItem(key, value)),
    remove: async (key: string) => void (await api.removeItem(key)),
  }
}

function buildQr(webApp: MaxWebApp): QrFeature {
  return {
    async scan(options) {
      try {
        const result = await webApp.openCodeReader(options?.max?.fileSelect ?? true)
        const value = result?.value
        if (typeof value !== 'string' || value.length === 0) {
          throw new UnibridgeError('user_declined', 'The user closed the QR scanner')
        }
        return value
      } catch (error) {
        throw maxFailure(error, 'The user closed the QR scanner', 'MAX openCodeReader failed')
      }
    },
  }
}

/** MAX returns string-valued dimensions; parse them strictly into positive CSS pixels. */
function parseMaxViewportDimension(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined
  const parsed = Number(value)
  return isValidViewportDimension(parsed) ? parsed : undefined
}

function buildViewport(webApp: MaxWebApp): { feature: FeatureMap['viewport']; dispose: () => void } | undefined {
  const getViewportSize = webApp.getViewportSize
  if (typeof getViewportSize !== 'function') return undefined
  const store = createViewportStore()
  let disposed = false

  try {
    void Promise.resolve(getViewportSize.call(webApp)).then(
      (size: { width?: unknown; height?: unknown } | null | undefined) => {
        if (disposed || !size) return
        const width = parseMaxViewportDimension(size.width)
        const height = parseMaxViewportDimension(size.height)
        if (width === undefined || height === undefined) return
        store.set({ width, height })
      },
      () => {},
    )
  } catch {
    // A synchronous failure leaves the snapshot pending, same as a rejected request.
  }

  return {
    feature: store.feature,
    dispose() {
      disposed = true
      store.clear()
    },
  }
}

function buildFeatures(webApp: MaxWebApp, env: Environment, os: OperatingSystem): Partial<FeatureMap> {
  const native = os === 'ios' || os === 'android'
  const features: Partial<FeatureMap> = {
    lifecycle: { ready: () => webApp.ready(), close: () => webApp.close() },
    links: { openLink: (url) => webApp.openLink(url) },
    theme: createMediaQueryTheme(env),
    backButton: wrapBackButton(webApp.BackButton),
    closingConfirmation: {
      set: (enabled) => (enabled ? webApp.enableClosingConfirmation() : webApp.disableClosingConfirmation()),
    },
    qr: buildQr(webApp),
    phone: {
      request: () =>
        webApp.requestContact().then(
          ({ phone, ...rest }): PhoneResult => {
            const proof: Record<string, string | number | boolean> = {}
            for (const [key, value] of Object.entries(rest)) {
              if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
                proof[key] = value
              }
            }
            return { phone: typeof phone === 'string' ? phone : undefined, proof }
          },
          (error: unknown) => {
            throw maxFailure(error, 'The user declined to share the phone number', 'MAX requestContact failed')
          },
        ),
    },
  }

  if (native) {
    features.haptics = {
      impact: (style = 'medium', options) =>
        fireAndForget(webApp.HapticFeedback.impactOccurred(style, options?.max?.disableVibrationFallback === true)),
      notification: (type, options) =>
        fireAndForget(
          webApp.HapticFeedback.notificationOccurred(type, options?.max?.disableVibrationFallback === true),
        ),
      selection: (options) =>
        fireAndForget(webApp.HapticFeedback.selectionChanged(options?.max?.disableVibrationFallback === true)),
    }
    features.storage = createStorage({}, wrapPromiseStorage(webApp.DeviceStorage))
    features.secureStorage = createStorage({ maxKeys: 10 }, wrapPromiseStorage(webApp.SecureStorage))
    features.share = {
      async share(request) {
        const params = normalizeShare(request)
        try {
          const { status } = await webApp.shareContent(params)
          if (status === 'cancelled') {
            throw new UnibridgeError('user_declined', 'The user cancelled the share sheet')
          }
        } catch (error) {
          if (error instanceof UnibridgeError) throw error
          throw new UnibridgeError('request_failed', 'MAX shareContent failed', { cause: error })
        }
      },
    }
  }
  return features
}

export const maxAdapter: PlatformAdapter<MaxWebApp> = {
  id: 'max',
  async connect({ env, sdkUrls, timeouts }): Promise<AdapterSession<MaxWebApp>> {
    const webApp = await ensureSdk(
      env,
      sdkUrls.max ?? MAX_SDK_URL,
      getWebApp,
      'window.WebApp (MAX Bridge)',
      timeouts.sdkLoadMs,
    )
    const os = mapOs(webApp.platform)
    const chat = readChatExtras(webApp.initDataUnsafe)
    const launch: LaunchInfo = {
      platform: 'max',
      os,
      clientVersion: webApp.version ?? undefined,
      startParam: webApp.initDataUnsafe.start_param,
      locale: webApp.initDataUnsafe.user?.language_code,
      user: mapWebAppUser(webApp.initDataUnsafe.user),
      signedPayload: webApp.initData ? { kind: 'max-init-data', raw: webApp.initData } : undefined,
      extras: chat ? { max: chat } : undefined,
    }
    const features = buildFeatures(webApp, env, os)
    const viewport = buildViewport(webApp)
    if (viewport) features.viewport = viewport.feature
    return { launch, features, native: webApp, dispose: viewport?.dispose }
  },
}
