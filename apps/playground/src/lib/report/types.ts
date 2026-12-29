import type {
  ClosingConfirmationFeature,
  FeatureName,
  HapticsFeature,
  Insets,
  LaunchExtras,
  LaunchInfo,
  LifecycleFeature,
  SafeArea,
  StorageFeature,
} from '@unibridge/core'

/** Exhaustive list of `@unibridge/core` FeatureMap keys (compile error if any key is missing). */
const ALL_FEATURES: Record<FeatureName, true> = {
  lifecycle: true,
  links: true,
  haptics: true,
  backButton: true,
  closingConfirmation: true,
  theme: true,
  storage: true,
  cloudStorage: true,
  secureStorage: true,
  phone: true,
  dialog: true,
  qr: true,
  share: true,
  location: true,
  safeArea: true,
  viewport: true,
  fullscreen: true,
}

export const FEATURE_NAMES = Object.keys(ALL_FEATURES) as FeatureName[]

/** Storage key used by safe probes. Removed before the probe returns. */
export const PROBE_STORAGE_KEY = 'unibridge-verify'

export const REPORT_KIND = 'unibridge-verification' as const

export type CapabilityMark = 'yes' | 'no' | 'pending'

/** `probed` is an API result, not a human Pass. */
export type CheckDisposition = 'probed' | 'needs-human' | 'unsupported' | 'error' | 'pending'

export interface ReportCheck {
  id: string
  disposition: CheckDisposition
  detail: string
}

export interface ReportSummary {
  probed: number
  needsHuman: number
  error: number
  unsupported: number
  pending: number
  total: number
}

export interface VerificationReport {
  kind: typeof REPORT_KIND
  collectedAt: string
  session: {
    status: string
    platform: string | null
    os: string | null
    clientVersion: string | null
    startParam: string | null
    scheme: string | null
    extras: LaunchExtras | null
    backPresses: number
  }
  capabilities: Record<FeatureName, CapabilityMark>
  safeArea: {
    source: SafeArea['source']
    total: Insets
  }
  controls: {
    back: { mode: string; visible: boolean }
    main: { mode: string; visible: boolean }
    secondary: { mode: string; visible: boolean }
    dialog: { mode: string }
  }
  launch: LaunchInfo | null
  checks: ReportCheck[]
  log: string[]
}

export interface ProbeTarget {
  lifecycle?: LifecycleFeature
  storage?: StorageFeature
  cloudStorage?: StorageFeature
  secureStorage?: StorageFeature
  haptics?: HapticsFeature
  closingConfirmation?: ClosingConfirmationFeature
}

export interface ReportSnapshot {
  now?: Date
  status: string
  platform: string | null
  scheme: string | null
  launch: LaunchInfo | null
  ready: boolean
  supports: (name: FeatureName) => boolean
  safeArea: VerificationReport['safeArea']
  controls: VerificationReport['controls']
  backPresses: number
  log: readonly string[]
}
