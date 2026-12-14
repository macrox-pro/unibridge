import { isUnibridgeError } from '@unibridge/core'

import type { CheckDisposition, ReportCheck, ReportSummary, VerificationReport } from './types'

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

export function formatError(error: unknown): string {
  if (isUnibridgeError(error)) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

export function summarizeChecks(checks: readonly ReportCheck[]): ReportSummary {
  const counts: Record<CheckDisposition, number> = {
    probed: 0,
    'needs-human': 0,
    unsupported: 0,
    error: 0,
    pending: 0,
  }
  for (const check of checks) {
    counts[check.disposition] += 1
  }
  return {
    probed: counts.probed,
    needsHuman: counts['needs-human'],
    error: counts.error,
    unsupported: counts.unsupported,
    pending: counts.pending,
    total: checks.length,
  }
}
