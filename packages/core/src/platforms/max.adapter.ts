import { UnibridgeError } from '../errors'
import type {
  AdapterSession,
  Environment,
  FeatureMap,
  ImpactStyle,
  LaunchInfo,
  OperatingSystem,
  PhoneResult,
  PlatformAdapter,
} from '../types'
import { createMediaQueryTheme, fireAndForget, loadScript } from '../utils'

export const MAX_SDK_URL = 'https://st.max.ru/js/max-web-app.js'

/** The subset of `window.WebApp` (MAX Bridge) used by the adapter. */
export interface MaxWebApp {
  initData: string | null
  initDataUnsafe: {
    start_param?: string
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
  HapticFeedback: {
    impactOccurred(style: ImpactStyle): Promise<unknown>
    notificationOccurred(type: 'success' | 'warning' | 'error'): Promise<unknown>
    selectionChanged(): Promise<unknown>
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

function buildFeatures(webApp: MaxWebApp, env: Environment, os: OperatingSystem): Partial<FeatureMap> {
  const native = os === 'ios' || os === 'android'
  const features: Partial<FeatureMap> = {
    lifecycle: { ready: () => webApp.ready(), close: () => webApp.close() },
    links: { openLink: (url) => webApp.openLink(url) },
    // MAX Bridge exposes no theme API; follow the system scheme.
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

  // Haptics and DeviceStorage are not supported by the MAX desktop and web clients.
  if (native) {
    features.haptics = {
      impact: (style = 'medium') => fireAndForget(webApp.HapticFeedback.impactOccurred(style)),
      notification: (type) => fireAndForget(webApp.HapticFeedback.notificationOccurred(type)),
      selection: () => fireAndForget(webApp.HapticFeedback.selectionChanged()),
    }
    features.storage = {
      scope: 'device',
      get: async (key) => (await webApp.DeviceStorage.getItem(key))?.value ?? null,
      set: async (key, value) => void (await webApp.DeviceStorage.setItem(key, value)),
      remove: async (key) => void (await webApp.DeviceStorage.removeItem(key)),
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
    }
    return { launch, features: buildFeatures(webApp, env, os), native: webApp }
  },
}
