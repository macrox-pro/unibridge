import type { FeatureName } from '@unibridge/core'

import { formatCollectedAt, formatProbeLog } from './format'
import { buildHumanChecks } from './human-checks'
import { runSafeProbes } from './probes'
import {
  FEATURE_NAMES,
  REPORT_KIND,
  type CapabilityMark,
  type ProbeTarget,
  type ReportCheck,
  type ReportSnapshot,
  type VerificationReport,
} from './types'

export function capabilityMarks(
  ready: boolean,
  supports: (name: FeatureName) => boolean,
): Record<FeatureName, CapabilityMark> {
  const marks = {} as Record<FeatureName, CapabilityMark>
  for (const name of FEATURE_NAMES) {
    marks[name] = ready ? (supports(name) ? 'yes' : 'no') : 'pending'
  }
  return marks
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
    checks: [...probes, ...buildHumanChecks(snapshot)],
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
