import { UnibridgeError } from '../errors'
import type {
  AdapterSession,
  Environment,
  FeatureMap,
  ImpactStyle,
  LaunchInfo,
  OperatingSystem,
  PlatformAdapter,
  ThemeFeature,
} from '../types'
import { loadScript } from '../utils'

export const TELEGRAM_SDK_URL = 'https://telegram.org/js/telegram-web-app.js'

/** The subset of `window.Telegram.WebApp` used by the adapter. */
export interface TelegramWebApp {
  initData: string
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
  version: string
  platform: string
  colorScheme: 'light' | 'dark'
  isVersionAtLeast(version: string): boolean
  ready(): void
  close(): void
  openLink(url: string): void
  enableClosingConfirmation(): void
  disableClosingConfirmation(): void
  requestContact(callback: (sent: boolean) => void): void
  onEvent(event: string, handler: () => void): void
  offEvent(event: string, handler: () => void): void
  HapticFeedback: {
    impactOccurred(style: ImpactStyle): void
    notificationOccurred(type: 'success' | 'warning' | 'error'): void
    selectionChanged(): void
  }
  BackButton: {
    show(): void
    hide(): void
    onClick(handler: () => void): void
    offClick(handler: () => void): void
  }
  DeviceStorage: {
    setItem(key: string, value: string, callback?: (error: string | null, ok: boolean | null) => void): void
    getItem(key: string, callback: (error: string | null, value: string | null) => void): void
    removeItem(key: string, callback?: (error: string | null, ok: boolean | null) => void): void
  }
}

function mapOs(platform: string): OperatingSystem {
  if (platform.startsWith('android')) return 'android'
  if (platform === 'ios') return 'ios'
  if (platform === 'tdesktop' || platform === 'macos') return 'desktop'
  if (platform.startsWith('web')) return 'web'
  return 'unknown'
}

function getWebApp(env: Environment): TelegramWebApp | undefined {
  return (env.window as unknown as { Telegram?: { WebApp?: TelegramWebApp } } | undefined)?.Telegram?.WebApp
}

async function ensureWebApp(env: Environment, sdkUrl: string | false): Promise<TelegramWebApp> {
  let webApp = getWebApp(env)
  if (!webApp && sdkUrl !== false) {
    await loadScript(env, sdkUrl)
    webApp = getWebApp(env)
  }
  if (!webApp) {
    throw new UnibridgeError('sdk_load_failed', 'window.Telegram.WebApp is not available')
  }
  return webApp
}

function storageCall<T>(run: (done: (error: string | null, value: T | null) => void) => void): Promise<T | null> {
  return new Promise((resolve, reject) => {
    try {
      run((error, value) => {
        if (error) reject(new UnibridgeError('request_failed', `Telegram DeviceStorage failed: ${error}`))
        else resolve(value)
      })
    } catch (cause) {
      reject(new UnibridgeError('request_failed', 'Telegram DeviceStorage is not available', { cause }))
    }
  })
}

function buildFeatures(webApp: TelegramWebApp): Partial<FeatureMap> {
  const features: Partial<FeatureMap> = {
    lifecycle: { ready: () => webApp.ready(), close: () => webApp.close() },
    links: { openLink: (url) => webApp.openLink(url) },
  }

  const theme: ThemeFeature = {
    colorScheme: () => webApp.colorScheme,
    subscribe(handler) {
      const listener = () => handler(webApp.colorScheme)
      webApp.onEvent('themeChanged', listener)
      return () => webApp.offEvent('themeChanged', listener)
    },
  }
  features.theme = theme

  if (webApp.isVersionAtLeast('6.1')) {
    features.haptics = {
      impact: (style = 'medium') => webApp.HapticFeedback.impactOccurred(style),
      notification: (type) => webApp.HapticFeedback.notificationOccurred(type),
      selection: () => webApp.HapticFeedback.selectionChanged(),
    }
    features.backButton = {
      show: () => webApp.BackButton.show(),
      hide: () => webApp.BackButton.hide(),
      onClick(handler) {
        webApp.BackButton.onClick(handler)
        return () => webApp.BackButton.offClick(handler)
      },
    }
  }

  if (webApp.isVersionAtLeast('6.2')) {
    features.closingConfirmation = {
      set: (enabled) => (enabled ? webApp.enableClosingConfirmation() : webApp.disableClosingConfirmation()),
    }
  }

  if (webApp.isVersionAtLeast('6.9')) {
    features.phone = {
      request: () =>
        new Promise((resolve, reject) => {
          webApp.requestContact((sent) => {
            if (sent) resolve({})
            else reject(new UnibridgeError('user_declined', 'The user declined to share the phone number'))
          })
        }),
    }
  }

  if (webApp.isVersionAtLeast('9.0')) {
    const storage = webApp.DeviceStorage
    features.storage = {
      scope: 'device',
      get: async (key) => (await storageCall<string>((done) => storage.getItem(key, done))) ?? null,
      set: async (key, value) => void (await storageCall((done) => storage.setItem(key, value, done))),
      remove: async (key) => void (await storageCall((done) => storage.removeItem(key, done))),
    }
  }

  return features
}

export const telegramAdapter: PlatformAdapter<TelegramWebApp> = {
  id: 'telegram',
  async connect({ env, sdkUrls }): Promise<AdapterSession<TelegramWebApp>> {
    const webApp = await ensureWebApp(env, sdkUrls.telegram ?? TELEGRAM_SDK_URL)
    const user = webApp.initDataUnsafe.user
    const launch: LaunchInfo = {
      platform: 'telegram',
      os: mapOs(webApp.platform),
      clientVersion: webApp.version,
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
      signedPayload: webApp.initData ? { kind: 'telegram-init-data', raw: webApp.initData } : undefined,
    }
    return { launch, features: buildFeatures(webApp), native: webApp }
  },
}
