import { UnibridgeError } from '../errors'
import { assertShareRequest } from '../share'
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
import { createMediaQueryTheme, fireAndForget, loadScript } from '../utils'

export const MAX_SDK_URL = 'https://st.max.ru/js/max-web-app.js'

/** The subset of `window.WebApp` (MAX Bridge) used by the adapter. */
export interface MaxWebApp {
  initData: string | null
  initDataUnsafe: {
    start_param?: string
    chat_type?: string
    chat_instance?: string
    user?: {
      id: number
      first_name?: string
      last_name?: string
      username?: string
      language_code?: string
      photo_url?: string
    }
  }
  platform: string | null
  version: string | null
  ready(): void
  close(): void
  openLink(url: string): void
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
  DeviceStorage: {
    setItem(key: string, value: string): Promise<unknown>
    getItem(key: string): Promise<{ value?: string | null } | null>
    removeItem(key: string): Promise<unknown>
  }
  SecureStorage: {
    setItem(key: string, value: string): Promise<unknown>
    getItem(key: string): Promise<{ value?: string | null } | null>
    removeItem(key: string): Promise<unknown>
  }
}

function mapOs(platform: string | null): OperatingSystem {
  return platform === 'ios' || platform === 'android' || platform === 'desktop' || platform === 'web'
    ? platform
    : 'unknown'
}

function getWebApp(env: Environment): MaxWebApp | undefined {
  return (env.window as unknown as { WebApp?: MaxWebApp } | undefined)?.WebApp
}

async function ensureWebApp(env: Environment, sdkUrl: string | false): Promise<MaxWebApp> {
  let webApp = getWebApp(env)
  if (!webApp && sdkUrl !== false) {
    await loadScript(env, sdkUrl)
    webApp = getWebApp(env)
  }
  if (!webApp) throw new UnibridgeError('sdk_load_failed', 'window.WebApp (MAX Bridge) is not available')
  return webApp
}

function declinedOrFailed(error: unknown): UnibridgeError {
  const code = (error as { error?: { code?: string } } | undefined)?.error?.code ?? ''
  return code.includes('refused')
    ? new UnibridgeError('user_declined', 'The user declined to share the phone number', { cause: error })
    : new UnibridgeError('request_failed', 'MAX requestContact failed', { cause: error })
}

function wrapPromiseStorage(api: MaxWebApp['DeviceStorage']) {
  return {
    get: async (key: string) => (await api.getItem(key))?.value ?? null,
    set: async (key: string, value: string) => void (await api.setItem(key, value)),
    remove: async (key: string) => void (await api.removeItem(key)),
  }
}

function readExtras(webApp: MaxWebApp): LaunchInfo['extras'] {
  const chatType = webApp.initDataUnsafe.chat_type
  const chatInstance = webApp.initDataUnsafe.chat_instance
  if (!chatType && !chatInstance) return undefined
  return {
    max: {
      ...(chatType ? { chatType } : {}),
      ...(chatInstance ? { chatInstance } : {}),
    },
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
        if (error instanceof UnibridgeError) throw error
        const code = (error as { error?: { code?: string } } | undefined)?.error?.code ?? ''
        throw code.includes('refused')
          ? new UnibridgeError('user_declined', 'The user closed the QR scanner', { cause: error })
          : new UnibridgeError('request_failed', 'MAX openCodeReader failed', { cause: error })
      }
    },
  }
}

function buildFeatures(webApp: MaxWebApp, env: Environment, os: OperatingSystem): Partial<FeatureMap> {
  const native = os === 'ios' || os === 'android'
  const features: Partial<FeatureMap> = {
    lifecycle: { ready: () => webApp.ready(), close: () => webApp.close() },
    links: { openLink: (url) => webApp.openLink(url) },
    theme: createMediaQueryTheme(env),
    backButton: {
      show: () => webApp.BackButton.show(),
      hide: () => webApp.BackButton.hide(),
      onClick(handler) {
        webApp.BackButton.onClick(handler)
        return () => webApp.BackButton.offClick(handler)
      },
    },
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
            throw declinedOrFailed(error)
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
        assertShareRequest(request)
        const params: { text?: string; link?: string } = {}
        if (request.text?.trim()) params.text = request.text
        if (request.link?.trim()) params.link = request.link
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
  async connect({ env, sdkUrls }): Promise<AdapterSession<MaxWebApp>> {
    const webApp = await ensureWebApp(env, sdkUrls.max ?? MAX_SDK_URL)
    const user = webApp.initDataUnsafe.user
    const os = mapOs(webApp.platform)
    const launch: LaunchInfo = {
      platform: 'max',
      os,
      clientVersion: webApp.version ?? undefined,
      startParam: webApp.initDataUnsafe.start_param,
      locale: user?.language_code,
      user: user && {
        id: String(user.id),
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
        languageCode: user.language_code,
        photoUrl: user.photo_url,
      },
      signedPayload: webApp.initData ? { kind: 'max-init-data', raw: webApp.initData } : undefined,
      extras: readExtras(webApp),
    }
    return { launch, features: buildFeatures(webApp, env, os), native: webApp }
  },
}
