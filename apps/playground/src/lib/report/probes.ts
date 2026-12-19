import type { ClosingConfirmationFeature, StorageFeature } from '@unibridge/core'

import { formatError } from './format'
import { PROBE_STORAGE_KEY, type ProbeTarget, type ReportCheck } from './types'

export const PROBE_IDS = [
  'lifecycle.ready',
  'storage.roundTrip',
  'cloudStorage.roundTrip',
  'secureStorage.roundTrip',
  'haptics.impact',
  'haptics.notification',
  'haptics.selection',
  'closingConfirmation.set',
] as const

export async function runSafeProbes(target: ProbeTarget, options?: { ready?: boolean }): Promise<ReportCheck[]> {
  if (options?.ready === false) {
    return PROBE_IDS.map((id) => ({ id, disposition: 'pending', detail: 'Not connected yet' }))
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

function unsupported(id: string): ReportCheck {
  return { id, disposition: 'unsupported', detail: 'Not available on this host' }
}

function callProbe(id: string, fn: () => void): ReportCheck {
  try {
    fn()
    return { id, disposition: 'probed', detail: 'call returned' }
  } catch (error) {
    return { id, disposition: 'error', detail: formatError(error) }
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
      return { id, disposition: 'error', detail: `${formatError(error)} (cleanup: ${formatError(cleanupError)})` }
    }
    return { id, disposition: 'error', detail: formatError(error) }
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
      cleanup = ` (cleanup: ${formatError(cleanupError)})`
    }
    return { id, disposition: 'error', detail: `${formatError(error)}${cleanup}` }
  }
}
