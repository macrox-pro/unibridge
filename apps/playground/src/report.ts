import { isUnibridgeError } from '@unibridge/core'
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

/**
 * `Europe/Moscow` wall time with a fixed `+03:00` offset (Moscow has no DST).
 */
export function formatCollectedAt(date: Date): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes): string => {
    const found = parts.find((part) => part.type === type)
    if (!found) throw new Error(`missing date part ${type}`)
    return found.value
  }
  return `${read('year')}-${read('month')}-${read('day')}T${read('hour')}:${read('minute')}:${read('second')}+03:00`
}

export function reportFilename(report: VerificationReport): string {
  const platform = report.session.platform ?? 'none'
  const stamp = report.collectedAt.slice(0, 19).replaceAll(':', '-')
  return `unibridge-report-${platform}-${stamp}.json`
}

export function formatProbeLog(check: ReportCheck): string {
  if (check.disposition === 'probed') return `[probed] ${check.id}: ${check.detail}`
  if (check.disposition === 'error') return `[err] ${check.id}: ${check.detail}`
  if (check.disposition === 'pending') return `[pending] ${check.id}: ${check.detail}`
  return `[skip] ${check.id}: ${check.detail}`
}

export async function runSafeProbes(target: ProbeTarget, options?: { ready?: boolean }): Promise<ReportCheck[]> {
  if (options?.ready === false) {
    return PROBE_IDS.map((id) => ({ id, disposition: 'pending', detail: 'bridge not ready' }))
  }

  const checks: ReportCheck[] = []
  const lifecycle = target.lifecycle
  checks.push(lifecycle ? callProbe('lifecycle.ready', () => lifecycle.ready()) : unsupported('lifecycle.ready'))
  checks.push(await probeStorage('storage.roundTrip', target.storage))
  checks.push(await probeStorage('cloudStorage.roundTrip', target.cloudStorage))
  checks.push(await probeStorage('secureStorage.roundTrip', target.secureStorage))

  const haptics = target.haptics
  if (!haptics) {
    checks.push(unsupported('haptics.impact'), unsupported('haptics.notification'), unsupported('haptics.selection'))
  } else {
    checks.push(
      callProbe('haptics.impact', () => haptics.impact('medium')),
      callProbe('haptics.notification', () => haptics.notification('success')),
      callProbe('haptics.selection', () => haptics.selection()),
    )
  }

  checks.push(probeClosing(target.closingConfirmation))
  return checks
}

export function buildVerificationReport(snapshot: ReportSnapshot, probes: readonly ReportCheck[]): VerificationReport {
  const launch = snapshot.launch
  const collectedAt = formatCollectedAt(snapshot.now ?? new Date())
  const probeLines = probes.map(formatProbeLog)
  return {
    kind: REPORT_KIND,
    collectedAt,
    session: {
      status: snapshot.status,
      platform: snapshot.platform,
      os: launch?.os ?? null,
      clientVersion: launch?.clientVersion ?? null,
      startParam: launch?.startParam ?? null,
      scheme: snapshot.scheme,
      extras: launch?.extras ?? null,
      backPresses: snapshot.backPresses,
    },
    capabilities: capabilityMarks(snapshot.ready, snapshot.supports),
    safeArea: snapshot.safeArea,
    controls: snapshot.controls,
    launch,
    checks: [...probes, ...humanChecks(snapshot)],
    log: [...probeLines, ...snapshot.log],
  }
}

export async function collectVerificationReport(
  snapshot: ReportSnapshot,
  target: ProbeTarget,
): Promise<VerificationReport> {
  const probes = await runSafeProbes(target, { ready: snapshot.ready })
  return buildVerificationReport(snapshot, probes)
}

const PROBE_IDS = [
  'lifecycle.ready',
  'storage.roundTrip',
  'cloudStorage.roundTrip',
  'secureStorage.roundTrip',
  'haptics.impact',
  'haptics.notification',
  'haptics.selection',
  'closingConfirmation.set',
] as const

function capabilityMarks(
  ready: boolean,
  supports: (name: FeatureName) => boolean,
): Record<FeatureName, CapabilityMark> {
  const marks = {} as Record<FeatureName, CapabilityMark>
  for (const name of FEATURE_NAMES) {
    marks[name] = ready ? (supports(name) ? 'yes' : 'no') : 'pending'
  }
  return marks
}

function humanChecks(snapshot: ReportSnapshot): ReportCheck[] {
  const { ready, supports, launch, controls } = snapshot
  const startParam = launch?.startParam
  const startDetail =
    startParam != null
      ? `startParam is ${JSON.stringify(startParam)}. Compare it with the deep link.`
      : 'No startParam in this launch. Confirm that matches how you opened the app.'
  return [
    alwaysHuman(ready, 'startParam.matchesDeepLink', startDetail),
    gate(ready, supports('links'), 'links.openLink', 'Opens an HTTPS page'),
    gate(
      ready,
      supports('links'),
      'links.openLink.tryInstantView',
      'Does not throw; Instant View when the client supports it',
    ),
    alwaysHuman(ready, 'backButton.press', 'Press the host or fallback back button and check the counter'),
    alwaysHuman(
      ready,
      'mainButton.appearance',
      `mode ${controls.main.mode}, ${controls.main.visible ? 'visible' : 'hidden'}; confirm the host or fallback button`,
    ),
    alwaysHuman(
      ready,
      'secondaryButton.appearance',
      `mode ${controls.secondary.mode}, ${controls.secondary.visible ? 'visible' : 'hidden'}; confirm the host or fallback button`,
    ),
    gate(
      ready,
      supports('closingConfirmation'),
      'closingConfirmation.prompt',
      'API set is probed separately; try to close and confirm the prompt',
    ),
    gate(ready, supports('haptics'), 'haptics.felt', 'Probe calls returned separately; vibration is not recorded'),
    gate(ready, supports('theme'), 'theme.followsHost', 'Confirm the scheme follows the host'),
    alwaysHuman(ready, 'dialog.alert', `Visible UI (mode ${controls.dialog.mode})`),
    alwaysHuman(ready, 'dialog.confirm', `Visible UI (mode ${controls.dialog.mode}); cancel is not an error`),
    alwaysHuman(ready, 'dialog.show', `Visible UI (mode ${controls.dialog.mode})`),
    gate(ready, supports('phone'), 'phone.request', 'Resolves or user_declined. May send the number to the bot.'),
    gate(ready, supports('qr'), 'qr.scan', 'Returns text or user_declined'),
    gate(ready, supports('qr'), 'qr.scan.cameraOnly', 'MAX camera-only option uses fileSelect=false'),
    gate(ready, supports('share'), 'share', 'Host share UI'),
    gate(ready, supports('location'), 'location.get', 'Returns a fix or user_declined'),
  ]
}

function gate(ready: boolean, supported: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'bridge not ready' }
  if (!supported) return { id, disposition: 'unsupported', detail: 'capability no' }
  return { id, disposition: 'needs-human', detail }
}

function alwaysHuman(ready: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'bridge not ready' }
  return { id, disposition: 'needs-human', detail }
}

function unsupported(id: string): ReportCheck {
  return { id, disposition: 'unsupported', detail: 'capability no' }
}

function callProbe(id: string, fn: () => void): ReportCheck {
  try {
    fn()
    return { id, disposition: 'probed', detail: 'call returned' }
  } catch (error) {
    return { id, disposition: 'error', detail: errorDetail(error) }
  }
}

function probeClosing(feature: ClosingConfirmationFeature | undefined): ReportCheck {
  const id = 'closingConfirmation.set'
  if (!feature) return unsupported(id)
  try {
    feature.set(true)
    feature.set(false)
    return { id, disposition: 'probed', detail: 'set(true) then set(false); close prompt not exercised' }
  } catch (error) {
    try {
      feature.set(false)
    } catch (cleanupError) {
      return { id, disposition: 'error', detail: `${errorDetail(error)} (cleanup: ${errorDetail(cleanupError)})` }
    }
    return { id, disposition: 'error', detail: errorDetail(error) }
  }
}

async function probeStorage(id: string, feature: StorageFeature | undefined): Promise<ReportCheck> {
  if (!feature) return unsupported(id)
  const value = `verify-${Date.now()}-${id}`
  try {
    await feature.set(PROBE_STORAGE_KEY, value)
    const got = await feature.get(PROBE_STORAGE_KEY)
    await feature.remove(PROBE_STORAGE_KEY)
    const after = await feature.get(PROBE_STORAGE_KEY)
    if (got !== value || after !== null) {
      return {
        id,
        disposition: 'error',
        detail: `round-trip mismatch get=${JSON.stringify(got)} afterRemove=${JSON.stringify(after)}`,
      }
    }
    return { id, disposition: 'probed', detail: 'set/get/remove ok' }
  } catch (error) {
    let cleanup = ''
    try {
      await feature.remove(PROBE_STORAGE_KEY)
    } catch (cleanupError) {
      cleanup = ` (cleanup: ${errorDetail(cleanupError)})`
    }
    return { id, disposition: 'error', detail: `${errorDetail(error)}${cleanup}` }
  }
}

function errorDetail(error: unknown): string {
  if (isUnibridgeError(error)) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}
