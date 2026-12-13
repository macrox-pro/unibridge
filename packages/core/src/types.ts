/**
 * Universal types shared by every platform adapter.
 *
 * Rule: a type in this file must describe a concept that exists on at least two
 * platforms. Platform-only concepts stay in the adapter and are reachable through
 * `bridge.native()`.
 */

/** Platforms that ship with the library. */
export type PlatformId = 'telegram' | 'vk' | 'ok' | 'max'

/**
 * Any platform id, including `browser` (the development fallback) and ids of
 * custom platforms registered by the application.
 */
export type AnyPlatformId = PlatformId | 'browser' | (string & {})

export type Unsubscribe = () => void

export type OperatingSystem = 'ios' | 'android' | 'desktop' | 'web' | 'unknown'

export type ColorScheme = 'light' | 'dark'

/** Normalised user data. It is NOT trusted: validate `signedPayload` on a backend. */
export interface UnibridgeUser {
  id: string
  firstName?: string
  lastName?: string
  username?: string
  languageCode?: string
  photoUrl?: string
}

/**
 * Raw, platform-signed launch data. Forward it to your backend, which verifies the
 * signature with the platform secret. The format depends on `kind`.
 */
export interface SignedPayload {
  kind: 'telegram-init-data' | 'max-init-data' | 'vk-launch-params' | (string & {})
  raw: string
}

export interface LaunchInfo {
  platform: AnyPlatformId
  os: OperatingSystem
  /** Version of the host client (Telegram Mini Apps version, MAX app version, ...). */
  clientVersion?: string
  user?: UnibridgeUser
  /** Deep-link parameter (`startapp`, URL hash on VK/OK). */
  startParam?: string
  locale?: string
  signedPayload?: SignedPayload
}

export type ImpactStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
export type NotificationType = 'success' | 'warning' | 'error'

export interface LifecycleFeature {
  /** Tells the host that the app finished loading. No-op where the host needs no signal. */
  ready(): void
  close(): void
}

export interface LinksFeature {
  /** Opens a URL in the external browser. */
  openLink(url: string): void
}

export interface HapticsFeature {
  impact(style?: ImpactStyle): void
  notification(type: NotificationType): void
  selection(): void
}

export interface BackButtonFeature {
  show(): void
  hide(): void
  onClick(handler: () => void): Unsubscribe
}

export interface ClosingConfirmationFeature {
  set(enabled: boolean): void
}

export interface ThemeFeature {
  colorScheme(): ColorScheme
  subscribe(handler: (scheme: ColorScheme) => void): Unsubscribe
}

export interface StorageFeature {
  /** `device` data stays on this device, `account` data follows the user. */
  readonly scope: 'device' | 'account'
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

export interface PhoneResult {
  /**
   * The phone number. Telegram delivers it to the bot instead of the app, so the
   * field is absent there.
   */
  phone?: string
  /** Platform proof for backend verification (signature, hash, auth date, ...). */
  proof?: Record<string, string | number | boolean>
}

export interface PhoneFeature {
  /** Rejects with `UnibridgeError` code `user_declined` when the user refuses. */
  request(): Promise<PhoneResult>
}

/**
 * Universal feature surface. Extend it with module augmentation to add custom
 * features for your own platforms:
 *
 * ```ts
 * declare module '@unibridge/core' {
 *   interface FeatureMap { share: ShareFeature }
 * }
 * ```
 */
export interface FeatureMap {
  lifecycle: LifecycleFeature
  links: LinksFeature
  haptics: HapticsFeature
  backButton: BackButtonFeature
  closingConfirmation: ClosingConfirmationFeature
  theme: ThemeFeature
  storage: StorageFeature
  phone: PhoneFeature
}

export type FeatureName = keyof FeatureMap

/** Browser facts an adapter may need, captured once so tests can fake them. */
export interface Environment {
  /** The `window` object, or `undefined` outside a browser. */
  readonly window: (Window & typeof globalThis) | undefined
  readonly rawSearch: string
  readonly search: URLSearchParams
  readonly hash: URLSearchParams
  readonly session: Storage | undefined
}

export interface SdkUrls {
  /** Telegram SDK URL. `false` means the page already loads it. */
  telegram?: string | false
  /** MAX SDK URL. `false` means the page already loads it. */
  max?: string | false
}

export interface AdapterContext {
  env: Environment
  sdkUrls: SdkUrls
}

export interface AdapterSession<TNative = unknown> {
  launch: LaunchInfo
  features: Partial<FeatureMap>
  /** The raw platform SDK handle, exposed through `bridge.native()`. */
  native: TNative
  dispose?(): void
}

export interface PlatformAdapter<TNative = unknown> {
  readonly id: AnyPlatformId
  connect(context: AdapterContext): Promise<AdapterSession<TNative>>
}

/**
 * Registration record of a platform. `detect` must be cheap and synchronous; `load`
 * lazily imports the adapter so unused platforms cost nothing at runtime.
 */
export interface PlatformDefinition {
  readonly id: AnyPlatformId
  detect(env: Environment): boolean
  load(): Promise<PlatformAdapter>
}
