import type { Bridge, FeatureName, Insets, LaunchInfo, SafeArea } from '@unibridge/core'
import { useCallback, useMemo, useState } from 'react'

import {
  collectVerificationReport,
  downloadJsonFile,
  reportFilename,
  summarizeChecks,
  type ProbeTarget,
  type ReportSummary,
  type VerificationReport,
} from '../lib/report'

export interface UseVerificationReportOptions {
  bridge: Bridge
  status: string
  platform: string | null
  scheme: string | null
  launch: LaunchInfo | null
  ready: boolean
  safeArea: { source: SafeArea['source']; total: Insets }
  controls: VerificationReport['controls']
  backPresses: number
  log: readonly string[]
  features: ProbeTarget
  replaceLog: (lines: string[]) => void
  appendLog: (line: string) => void
}

export function useVerificationReport(options: UseVerificationReportOptions) {
  const {
    bridge,
    status,
    platform,
    scheme,
    launch,
    ready,
    safeArea,
    controls,
    backPresses,
    log,
    features,
    replaceLog,
    appendLog,
  } = options

  const [report, setReport] = useState<VerificationReport | null>(null)
  const [reportText, setReportText] = useState<string | null>(null)
  const [reportName, setReportName] = useState('unibridge-report.json')
  const [collecting, setCollecting] = useState(false)

  const summary: ReportSummary | null = useMemo(() => (report ? summarizeChecks(report.checks) : null), [report])

  const collect = useCallback(async () => {
    setCollecting(true)
    try {
      const next = await collectVerificationReport(
        {
          status,
          platform,
          scheme,
          launch,
          ready,
          supports: (name: FeatureName) => bridge.supports(name),
          safeArea,
          controls,
          backPresses,
          log,
        },
        features,
      )
      const text = JSON.stringify(next, null, 2)
      setReport(next)
      setReportText(text)
      setReportName(reportFilename(next))
      replaceLog(next.log)
      try {
        await navigator.clipboard.writeText(text)
        appendLog('[ok] copy report')
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        appendLog(`[err] copy report: ${message}`)
      }
    } finally {
      setCollecting(false)
    }
  }, [
    appendLog,
    backPresses,
    bridge,
    controls,
    features,
    launch,
    log,
    platform,
    ready,
    replaceLog,
    safeArea,
    scheme,
    status,
  ])

  const download = useCallback(() => {
    if (reportText == null) return
    downloadJsonFile(reportName, reportText)
  }, [reportName, reportText])

  return {
    report,
    reportText,
    reportName,
    summary,
    collecting,
    collect,
    download,
  }
}
