/**
 * Universal types shared by every platform adapter.
 *
 * Rule: a type in this file must describe a concept that exists on at least two
 * platforms. Platform-only concepts stay in the adapter and are reachable through
 * `bridge.nativeOf()`.
 *
 * Exception: `FeatureMap.dialog` is Telegram-only today. Hosts without native
 * dialogs still share one dialog surface through `createControls` fallbacks
 * (ADR 0007). Do not add further single-platform FeatureMap entries without
 * recording the exception the same way.
 */

/** Platforms that ship with the library. */
export type PlatformId = 'telegram' | 'vk' | 'max'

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

/**
 * Platform-specific launch fields that have no shared meaning. Only the key of the
 * connected platform is present.
 */
export interface LaunchExtras {
  telegram?: { chatType?: string; chatInstance?: string }
  max?: { chatType?: string; chatInstance?: string }
  /**
   * VK Bridge launch fields. `client` is `ok` when the host is OK
   * (`vk_client=ok` or `vk_platform` ending in `_ok`). OK is the same platform id
   * (`vk`) with a smaller feature set.
   */
  vk?: { client: 'vk' | 'ok'; ref?: string; appId?: string; platform?: string }
}

export interface LaunchInfo {
  platform: AnyPlatformId
  os: OperatingSystem
  /** Version of the host client (Telegram Mini Apps version, MAX app version, ...). */
  clientVersion?: string
  user?: UnibridgeUser
  /** Deep-link parameter (`startapp`, URL hash on VK). */
  startParam?: string
  locale?: string
  signedPayload?: SignedPayload
  extras?: LaunchExtras
}

export type ImpactStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
export type NotificationType = 'success' | 'warning' | 'error'

export interface LifecycleFeature {
  /** Tells the host that the app finished loading. No-op where the host needs no signal. */
  ready(): void
  close(): void
}

/**
 * Per-call options keyed by platform id. Adapters read their own key and ignore the rest.
 */
export interface OpenLinkOptions {
  telegram?: {
    /** Opens the page in Instant View when Telegram can render it (Bot API 6.4+). */
    tryInstantView?: boolean
  }
}

export interface HapticOptions {
  max?: {
    /** Allows constant-amplitude vibration on devices without variable amplitude. */
    disableVibrationFallback?: boolean
  }
}

export interface LinksFeature {
  /** Opens a URL in the external browser. */
  openLink(url: string, options?: OpenLinkOptions): void
}

export interface HapticsFeature {
  impact(style?: ImpactStyle, options?: HapticOptions): void
  notification(type: NotificationType, options?: HapticOptions): void
  selection(options?: HapticOptions): void
}

export interface BackButtonFeature {
  show(): void
  hide(): void
  onClick(handler: () => void): Unsubscribe
}

export interface ClosingConfirmationFeature {
  set(enabled: boolean): void
}

/**
 * Semantic host color slots. Only slots a host actually published are present.
 * CSS names use kebab-case after the configured prefix (e.g. `background` →
 * `--ub-theme-background`).
 */
export type ThemeColorSlot =
  | 'background'
  | 'secondaryBackground'
  | 'text'
  | 'hint'
  | 'link'
  | 'button'
  | 'buttonText'
  | 'headerBackground'
  | 'accentText'
  | 'sectionBackground'
  | 'sectionHeaderText'
  | 'subtitle'
  | 'destructive'
  | 'separator'
  | 'bottomBar'

/** Host color snapshot. Missing slots are omitted; never invent hex values. */
export type ThemeColors = Partial<Record<ThemeColorSlot, string>>

/**
 * Options for writing host colors as CSS custom properties.
 * Name resolution (first match wins): platform `vars` → platform `prefix` →
 * top-level `vars` → top-level `prefix` → `--ub-theme-` + kebab slot.
 */
export interface ThemeCssOptions {
  /** CSS variable prefix. Default `--ub-theme-`. */
  prefix?: string
  /** Per-slot property names (full names, including `--`). */
  vars?: Partial<Record<ThemeColorSlot, string>>
  /** Overrides keyed by `bridge.platform` (e.g. `telegram`, `vk`). */
  platforms?: Partial<Record<string, { prefix?: string; vars?: Partial<Record<ThemeColorSlot, string>> }>>
}

export interface ThemeFeature {
  colorScheme(): ColorScheme
  /**
   * Host palette when the platform publishes colors (Telegram `themeParams`).
   * `undefined` when the host only reports light/dark (VK, MAX, browser).
   * The returned object keeps its identity until the palette changes, so snapshot
   * consumers may cache by reference.
   */
  colors(): ThemeColors | undefined
  subscribe(handler: (scheme: ColorScheme) => void): Unsubscribe
}

/** Constraints a storage enforces. Unset fields mean the platform documents no limit. */
export interface StorageLimits {
  maxKeyLength?: number
  keyPattern?: RegExp
  maxValueSize?: number
  valueUnit?: 'chars' | 'bytes'
  /** Informational: the host enforces it. */
  maxKeys?: number
  /** Informational: the host enforces it. */
  maxTotalBytes?: number
  /** The host cannot tell an empty value from a missing key. */
  emptyValueIsAbsent?: boolean
}

/**
 * Key-value storage. Three kinds exist as separate features: `storage` (this device),
 * `cloudStorage` (follows the account) and `secureStorage` (encrypted on the device).
 *
 * `createStorage` rejects a bad key or value (`maxKeyLength`, `keyPattern`,
 * `maxValueSize` / `valueUnit`) with `UnibridgeError` code `invalid_argument`.
 * `maxKeys` and `maxTotalBytes` are informational: the host enforces them.
 */
export interface StorageFeature {
  readonly limits: Readonly<StorageLimits>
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

export type DialogButtonStyle = 'default' | 'ok' | 'close' | 'cancel' | 'destructive'

export interface DialogButton {
  id: string
  text?: string
  style?: DialogButtonStyle
}

export interface DialogRequest {
  title?: string
  message: string
  buttons?: DialogButton[]
}

/**
 * Native host dialogs. These methods never throw `user_declined`: cancel on
 * `confirm` resolves to `false`; `show` resolves to the pressed button id or `null`
 * when the host returns an empty id.
 */
export interface DialogFeature {
  /** Resolves after the alert is closed. */
  alert(message: string): Promise<void>
  /** Resolves `true` when accepted and `false` when cancelled. */
  confirm(message: string): Promise<boolean>
  /** Resolves the pressed button id, or `null` when the host returns an empty id. */
  show(request: DialogRequest): Promise<string | null>
}

export interface QrScanOptions {
  /** Text under the scanner title. Hosts without this field ignore it. */
  hint?: string
  max?: { fileSelect?: boolean }
}

export interface QrFeature {
  /**
   * Resolves with the scanned text. Rejects `user_declined` when the user closes
   * the scanner. On Telegram below 7.7 the host does not report closure, so the
   * promise stays pending until a code is scanned (no timeout).
   */
  scan(options?: QrScanOptions): Promise<string>
}

export interface ShareRequest {
  link?: string
  text?: string
}

export interface ShareOptions {
  vk?: {
    /** Prefills / selects this user in the VK share UI (`user_id`). */
    userId?: number
  }
}

/**
 * Share a link and/or text through the host UI.
 * Rejects `invalid_argument` when both fields are missing or empty.
 * Rejects `user_declined` when the user cancels (where the host reports that).
 */
export interface ShareFeature {
  share(request: ShareRequest, options?: ShareOptions): Promise<void>
}

export interface Location {
  lat: number
  lng: number
  /** Horizontal accuracy radius in meters, when reported by the host. */
  accuracy?: number
}

export interface LocationFeature {
  /**
   * Requests a single location fix.
   * Rejects `user_declined` when the user refuses access.
   * Rejects `request_failed` when location services are unavailable or fail.
   */
  get(): Promise<Location>
}

export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

/** Host-reported safe-area layers (hardware/OS + host chrome). */
export interface SafeAreaLayers {
  device: Insets
  content: Insets
}

/**
 * Layered safe-area snapshot used by resolvers and CSS sync.
 * `source` summarises which layer won at least one edge.
 */
export interface SafeArea {
  source: 'override' | 'host' | 'css-env' | 'none'
  /** Hardware/OS safe area (notch, status bar, home indicator). */
  device: Insets
  /** Host UI chrome safe area (Telegram header/bar; zeros where host has none). */
  content: Insets
  /** Combined inset per side — what app content should pad against. */
  total: Insets
}

/**
 * Host-reported insets only. Layered fallback (override / CSS env) lives in
 * `resolveSafeArea` and framework bindings, not in this feature.
 */
export interface SafeAreaFeature {
  /** `undefined` until this host has reported insets. */
  get(): SafeAreaLayers | undefined
  subscribe(handler: (value: SafeAreaLayers | undefined) => void): Unsubscribe
}

/** Visible app viewport in CSS pixels. Both dimensions are finite and greater than zero. */
export interface ViewportSnapshot {
  width: number
  height: number
}

/**
 * Visible app viewport snapshot. `get()` returns `undefined` until a complete
 * valid pair is available; `subscribe` notifies on resolved changes, including
 * late host data.
 */
export interface ViewportFeature {
  get(): ViewportSnapshot | undefined
  subscribe(handler: (value: ViewportSnapshot | undefined) => void): Unsubscribe
}

/** Which surface reports the fullscreen presentation state. */
export type FullscreenScope = 'host-shell' | 'host-placement' | 'document-target'

/** Source-scoped fullscreen presentation state. */
export type FullscreenSnapshot = Readonly<{
  fullscreen: boolean
  scope: FullscreenScope
}>

/**
 * Fullscreen state and optional controls. `get()` returns `undefined` while the
 * active source is unknown; `subscribe` notifies on boolean or scope changes.
 * Controls may be omitted when policy has no candidate for an operation; a
 * configured control can still reject when the active source cannot perform it.
 * Matching concurrent commands share an outcome; opposite commands reject while
 * a transition is pending. Disposed sessions reject pending and future commands.
 * Host implementations settle without a host answer: Telegram rejects with `request_failed`
 * after `timeouts.fullscreenTransitionMs` (default 10 s) without `fullscreenChanged` or
 * `fullscreenFailed`.
 */
export interface FullscreenFeature {
  get(): FullscreenSnapshot | undefined
  subscribe(handler: (value: FullscreenSnapshot | undefined) => void): Unsubscribe
  /** Resolves after entry is confirmed. Browser implementations must be called from a user gesture. */
  request?: () => Promise<void>
  /** Resolves after exit is confirmed; returns immediately when composed state is already false. */
  exit?: () => Promise<void>
}

export type FullscreenPolicy = 'host-first' | 'host-only' | 'browser-only'

export interface FullscreenOptions {
  /**
   * Source routing for state and commands. Default `'host-first'` prefers host
   * controls and falls back to browser controls when absent. A true browser
   * target reading is visible even beside a host false; otherwise known host
   * state is preferred. `'browser-only'` ignores host and `'host-only'` never
   * reads or calls the DOM.
   */
  policy?: FullscreenPolicy
  /**
   * Application element compared by identity with `document.fullscreenElement`.
   * Defaults to `document.documentElement`; returning `null` means unresolved.
   */
  resolveBrowserTarget?: (document: Document) => Element | null
}

/**
 * Universal feature surface. Extend it with module augmentation to add custom
 * features for your own platforms:
 *
 * ```ts
 * declare module '@unibridge/core' {
 *   interface FeatureMap { myFeature: MyFeature }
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
  /** Data that stays on this device. */
  storage: StorageFeature
  /** Data that follows the user across devices. */
  cloudStorage: StorageFeature
  /** Encrypted device storage for tokens and secrets. */
  secureStorage: StorageFeature
  phone: PhoneFeature
  /**
   * Native host dialogs. Present on Telegram; absent on MAX, VK, and the browser
   * adapter. `createControls` still exposes a dialog surface with an application
   * fallback on those hosts. This is the recorded FeatureMap exception to the
   * two-platform rule.
   */
  dialog: DialogFeature
  qr: QrFeature
  share: ShareFeature
  location: LocationFeature
  safeArea: SafeAreaFeature
  viewport: ViewportFeature
  fullscreen: FullscreenFeature
}

export type FeatureName = keyof FeatureMap

/**
 * Raw SDK handles keyed by platform id. Built-in values are `unknown`: the adapter
 * SDK interfaces are not part of the public `@unibridge/core` types. Narrow the
 * handle at the call site, or augment this map for a custom platform.
 */
export interface NativeMap {
  telegram: unknown
  max: unknown
  vk: unknown
  browser: unknown
}

/** Browser facts an adapter may need, captured once so tests can fake them. */
export interface Environment {
  /** The `window` object, or `undefined` outside a browser. */
  readonly window: (Window & typeof globalThis) | undefined
  readonly rawSearch: string
  readonly search: URLSearchParams
  /** The raw `location.hash` without the leading `#` (a snapshot, like `search`). */
  readonly rawHash: string
  readonly hash: URLSearchParams
  readonly session: Storage | undefined
}

export interface SdkUrls {
  /** Telegram SDK URL. `false` means the page already loads it. */
  telegram?: string | false
  /** MAX SDK URL. `false` means the page already loads it. */
  max?: string | false
}

/**
 * Upper bounds, in milliseconds, for waits that depend on the mini-app host. Each value must
 * be a finite number above 0 and at most 2147483647 (larger delays overflow browser timers);
 * anything else fails `createBridge` with `invalid_argument`. Omitted fields use the defaults.
 */
export interface BridgeTimeouts {
  /**
   * Loading a platform SDK script that fires neither `load` nor `error`. `connect()` then
   * rejects with `sdk_load_failed`. Default `15000`.
   */
  sdkLoadMs?: number
  /**
   * A Telegram `fullscreen.request()` / `exit()` command waiting for `fullscreenChanged` or
   * `fullscreenFailed`. The command then rejects with `request_failed`. Default `10000`.
   */
  fullscreenTransitionMs?: number
}

export interface AdapterContext {
  env: Environment
  sdkUrls: SdkUrls
  /** `BridgeTimeouts` with defaults applied, so adapters always read numbers. */
  timeouts: Required<BridgeTimeouts>
}

export type ControlMode = 'pending' | 'native' | 'fallback'

export type ControlName = 'backButton' | 'mainButton' | 'secondaryButton' | 'dialog'

export interface ControlHandle<T> {
  update(next: T): void
  release(): void
}

export interface BackConfig {
  visible?: boolean
  onClick: () => void
}

export interface BackState {
  mode: ControlMode
  visible: boolean
  press: () => void
}

export type ButtonPosition = 'left' | 'right' | 'top' | 'bottom'

export interface ButtonConfig {
  text: string
  visible?: boolean
  disabled?: boolean
  loading?: boolean
  color?: string
  textColor?: string
  position?: ButtonPosition
  onClick: () => void
}

export interface ButtonState {
  mode: ControlMode
  visible: boolean
  text: string
  disabled: boolean
  loading: boolean
  color?: string
  textColor?: string
  position?: ButtonPosition
  press: () => void
}

export type PendingDialog =
  | { kind: 'alert'; message: string; resolve: () => void }
  | { kind: 'confirm'; message: string; resolve: (ok: boolean) => void }
  | { kind: 'show'; request: DialogRequest; resolve: (id: string | null) => void }

export interface DialogState {
  mode: ControlMode
  current: PendingDialog | null
}

export interface ControlStateMap {
  backButton: BackState
  mainButton: ButtonState
  secondaryButton: ButtonState
  dialog: DialogState
}

/** Native bottom-button driver attached by a platform adapter (Telegram Main/SecondaryButton). */
export interface ButtonDriver {
  sync(state: ButtonState): void
  hide(): void
  onClick(handler: () => void): Unsubscribe
}

export interface ControlDrivers {
  mainButton?: ButtonDriver
  secondaryButton?: ButtonDriver
}

export interface ControlsOptions {
  /**
   * When `true` and `bridge.platform === 'browser'`, controls start in `'fallback'`
   * instead of waiting for `'ready'`. Default `false`.
   */
  eagerFallback?: boolean
  /**
   * When `true`, `'error'` bridge status still activates `'fallback'` mode.
   * Default `false`.
   */
  fallbackOnError?: boolean
}

export interface AdapterSession<TNative = unknown> {
  launch: LaunchInfo
  features: Partial<FeatureMap>
  /** The raw platform SDK handle, exposed through `bridge.native()`. */
  native: TNative
  /** Optional native host-control drivers (attached inside lazy adapters only). */
  drivers?: ControlDrivers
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
