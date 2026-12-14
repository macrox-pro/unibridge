import { assertDialog } from '../dialog'
import { UnibridgeError } from '../errors'
import { toLocation } from '../location'
import { createStorage } from '../storage'
import type {
  AdapterSession,
  DialogFeature,
  Environment,
  FeatureMap,
  ImpactStyle,
  LaunchInfo,
  LocationFeature,
  Insets,
  OperatingSystem,
  PlatformAdapter,
  QrFeature,
  SafeAreaFeature,
  SafeAreaLayers,
  ThemeFeature,
} from '../types'
import { ensureSdk, mapWebAppUser, readChatExtras, wrapBackButton } from '../utils'
import type { RawWebAppUser } from '../utils'

export const TELEGRAM_SDK_URL = 'https://telegram.org/js/telegram-web-app.js'

/** The subset of `window.Telegram.WebApp` used by the adapter. */
export interface TelegramWebApp {
  initData: string
  initDataUnsafe: {
    start_param?: string
    chat_type?: string
    chat_instance?: string
    user?: RawWebAppUser
  }
  version: string
  platform: string
  colorScheme: 'light' | 'dark'
  safeAreaInset: Insets
  contentSafeAreaInset: Insets
  isVersionAtLeast(version: string): boolean
  ready(): void
  close(): void
  openLink(url: string, options?: { try_instant_view?: boolean }): void
  enableClosingConfirmation(): void
  disableClosingConfirmation(): void
  requestContact(callback: (sent: boolean) => void): void
  onEvent(event: string, handler: (...args: unknown[]) => void): void
  offEvent(event: string, handler: (...args: unknown[]) => void): void
  showAlert(message: string, callback?: () => void): void
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void
  showPopup(
    params: {
      title?: string
      message: string
      buttons?: Array<{ id?: string; type?: string; text?: string }>
    },
    callback?: (id: string) => void,
  ): void
  showScanQrPopup(params: { text?: string }, callback?: (text: string) => boolean | void): void
  closeScanQrPopup(): void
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
  DeviceStorage: CallbackStorageApi
  CloudStorage: CallbackStorageApi
  SecureStorage: CallbackStorageApi
  LocationManager?: TelegramLocationManager
}

interface CallbackStorageApi {
  setItem(key: string, value: string, callback?: (error: string | null, ok: boolean | null) => void): void
  getItem(key: string, callback: (error: string | null, value: string | null) => void): void
  removeItem(key: string, callback?: (error: string | null, ok: boolean | null) => void): void
}

export interface TelegramLocationData {
  latitude: number
  longitude: number
  altitude: number | null
  course: number | null
  speed: number | null
  horizontal_accuracy: number | null
  vertical_accuracy: number | null
  course_accuracy: number | null
  speed_accuracy: number | null
}

export interface TelegramLocationManager {
  isInited: boolean
  isLocationAvailable: boolean
  isAccessRequested: boolean
  isAccessGranted: boolean
  init(callback?: () => void): TelegramLocationManager
  getLocation(callback: (data: TelegramLocationData | null) => void): TelegramLocationManager
  openSettings(): TelegramLocationManager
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

function storageCall<T>(run: (done: (error: string | null, value: T | null) => void) => void): Promise<T | null> {
  return new Promise((resolve, reject) => {
    try {
      run((error, value) => {
        if (error) reject(new UnibridgeError('request_failed', `Telegram storage failed: ${error}`))
        else resolve(value)
      })
    } catch (cause) {
      reject(new UnibridgeError('request_failed', 'Telegram storage is not available', { cause }))
    }
  })
}

function wrapCallbackStorage(api: CallbackStorageApi) {
  return {
    get: async (key: string) => (await storageCall<string>((done) => api.getItem(key, done))) ?? null,
    set: async (key: string, value: string) => void (await storageCall((done) => api.setItem(key, value, done))),
    remove: async (key: string) => void (await storageCall((done) => api.removeItem(key, done))),
  }
}

function buildDialog(webApp: TelegramWebApp): DialogFeature {
  return {
    alert(message) {
      return new Promise((resolve) => {
        webApp.showAlert(message, () => resolve())
      })
    },
    confirm(message) {
      return new Promise((resolve) => {
        webApp.showConfirm(message, (confirmed) => resolve(confirmed))
      })
    },
    async show(request) {
      assertDialog(request)
      return new Promise((resolve) => {
        webApp.showPopup(
          {
            title: request.title,
            message: request.message,
            ...(request.buttons
              ? {
                  buttons: request.buttons.map((button) => ({
                    id: button.id,
                    type: button.style ?? 'default',
                    text: button.text,
                  })),
                }
              : {}),
          },
          (id) => resolve(id ? id : null),
        )
      })
    },
  }
}

function buildQr(webApp: TelegramWebApp): QrFeature {
  return {
    scan(options) {
      const hint = options?.hint
      if (hint !== undefined && hint.length > 64) {
        return Promise.reject(new UnibridgeError('invalid_argument', 'QR hint must be at most 64 characters'))
      }
      return new Promise((resolve, reject) => {
        let settled = false
        const onClosed = () => {
          if (settled) return
          settled = true
          webApp.offEvent('scanQrPopupClosed', onClosed)
          reject(new UnibridgeError('user_declined', 'The user closed the QR scanner'))
        }
        if (webApp.isVersionAtLeast('7.7')) {
          webApp.onEvent('scanQrPopupClosed', onClosed)
        }
        webApp.showScanQrPopup(hint ? { text: hint } : {}, (text) => {
          if (!text) return false
          if (settled) return true
          settled = true
          webApp.offEvent('scanQrPopupClosed', onClosed)
          resolve(text)
          return true
        })
      })
    },
  }
}

function readTelegramLayers(webApp: TelegramWebApp): SafeAreaLayers {
  return {
    device: { ...webApp.safeAreaInset },
    content: { ...webApp.contentSafeAreaInset },
  }
}

function buildSafeArea(webApp: TelegramWebApp): SafeAreaFeature {
  return {
    get: () => readTelegramLayers(webApp),
    subscribe(handler) {
      const listener = () => handler(readTelegramLayers(webApp))
      webApp.onEvent('safeAreaChanged', listener)
      webApp.onEvent('contentSafeAreaChanged', listener)
      return () => {
        webApp.offEvent('safeAreaChanged', listener)
        webApp.offEvent('contentSafeAreaChanged', listener)
      }
    },
  }
}

function buildLocation(manager: TelegramLocationManager): LocationFeature {
  let initTask: Promise<void> | undefined
  const ensureInited = () => {
    if (manager.isInited) return Promise.resolve()
    if (!initTask) {
      initTask = new Promise<void>((resolve, reject) => {
        try {
          manager.init(() => resolve())
        } catch (cause) {
          reject(new UnibridgeError('request_failed', 'Telegram LocationManager.init failed', { cause }))
        }
      }).catch((error: unknown) => {
        initTask = undefined
        throw error
      })
    }
    return initTask
  }

  return {
    async get() {
      await ensureInited()
      if (!manager.isLocationAvailable) {
        throw new UnibridgeError('request_failed', 'Telegram location services are unavailable')
      }
      return new Promise((resolve, reject) => {
        try {
          manager.getLocation((data) => {
            if (data === null) {
              reject(new UnibridgeError('user_declined', 'The user declined to share the location'))
              return
            }
            try {
              resolve(toLocation(data.latitude, data.longitude, data.horizontal_accuracy, 'Telegram LocationManager'))
            } catch (error) {
              reject(error)
            }
          })
        } catch (cause) {
          reject(new UnibridgeError('request_failed', 'Telegram LocationManager.getLocation failed', { cause }))
        }
      })
    },
  }
}

function buildFeatures(webApp: TelegramWebApp): Partial<FeatureMap> {
  const theme: ThemeFeature = {
    colorScheme: () => webApp.colorScheme,
    subscribe(handler) {
      const listener = () => handler(webApp.colorScheme)
      webApp.onEvent('themeChanged', listener)
      return () => webApp.offEvent('themeChanged', listener)
    },
  }

  const features: Partial<FeatureMap> = {
    lifecycle: { ready: () => webApp.ready(), close: () => webApp.close() },
    links: {
      openLink(url, options) {
        if (options?.telegram?.tryInstantView === true && webApp.isVersionAtLeast('6.4')) {
          webApp.openLink(url, { try_instant_view: true })
          return
        }
        webApp.openLink(url)
      },
    },
    theme,
  }

  if (webApp.isVersionAtLeast('6.1')) {
    features.haptics = {
      impact: (style = 'medium') => webApp.HapticFeedback.impactOccurred(style),
      notification: (type) => webApp.HapticFeedback.notificationOccurred(type),
      selection: () => webApp.HapticFeedback.selectionChanged(),
    }
    features.backButton = wrapBackButton(webApp.BackButton)
  }

  if (webApp.isVersionAtLeast('6.2')) {
    features.closingConfirmation = {
      set: (enabled) => (enabled ? webApp.enableClosingConfirmation() : webApp.disableClosingConfirmation()),
    }
    features.dialog = buildDialog(webApp)
  }

  if (webApp.isVersionAtLeast('6.4')) {
    features.qr = buildQr(webApp)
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
    features.cloudStorage = createStorage(
      {
        maxKeyLength: 128,
        keyPattern: /^[A-Za-z0-9_-]+$/,
        maxValueSize: 4096,
        valueUnit: 'chars',
        maxKeys: 1024,
      },
      wrapCallbackStorage(webApp.CloudStorage),
    )
  }

  if (webApp.isVersionAtLeast('8.0')) {
    features.safeArea = buildSafeArea(webApp)
    if (webApp.LocationManager) {
      features.location = buildLocation(webApp.LocationManager)
    }
  }

  if (webApp.isVersionAtLeast('9.0')) {
    features.storage = createStorage({ maxTotalBytes: 5 * 1024 * 1024 }, wrapCallbackStorage(webApp.DeviceStorage))
    features.secureStorage = createStorage({ maxKeys: 10 }, wrapCallbackStorage(webApp.SecureStorage))
  }

  return features
}

function readStartParam(webApp: TelegramWebApp, env: Environment): string | undefined {
  return webApp.initDataUnsafe.start_param || env.hash.get('tgWebAppStartParam') || undefined
}

export const telegramAdapter: PlatformAdapter<TelegramWebApp> = {
  id: 'telegram',
  async connect({ env, sdkUrls }): Promise<AdapterSession<TelegramWebApp>> {
    const webApp = await ensureSdk(env, sdkUrls.telegram ?? TELEGRAM_SDK_URL, getWebApp, 'window.Telegram.WebApp')
    const chat = readChatExtras(webApp.initDataUnsafe)
    const launch: LaunchInfo = {
      platform: 'telegram',
      os: mapOs(webApp.platform),
      clientVersion: webApp.version,
      startParam: readStartParam(webApp, env),
      locale: webApp.initDataUnsafe.user?.language_code,
      user: mapWebAppUser(webApp.initDataUnsafe.user),
      signedPayload: webApp.initData ? { kind: 'telegram-init-data', raw: webApp.initData } : undefined,
      extras: chat ? { telegram: chat } : undefined,
    }
    return { launch, features: buildFeatures(webApp), native: webApp }
  },
}
