import type { Bridge, FeatureName, Insets, LaunchInfo, SafeArea } from '@unibridge/core'
import { useCallback, useMemo, useState } from 'react'

import {
  collectVerificationReport,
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
  /** Called after the report JSON is written to the clipboard successfully. */
  onCopied?: () => void | Promise<void>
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
    onCopied,
  } = options

  const [report, setReport] = useState<VerificationReport | null>(null)
  const [reportText, setReportText] = useState<string | null>(null)
  const [collecting, setCollecting] = useState(false)

  const summary: ReportSummary | null = useMemo(() => (report ? summarizeChecks(report.checks) : null), [report])

  const copyReportText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        appendLog('[ok] copy report')
        await onCopied?.()
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        appendLog(`[err] copy report: ${message}`)
      }
    },
    [appendLog, onCopied],
  )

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
      replaceLog(next.log)
      await copyReportText(text)
    } catch (error) {
      appendLog(`[err] collect report: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setCollecting(false)
    }
  }, [
    appendLog,
    backPresses,
    bridge,
    controls,
    copyReportText,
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

  const copy = useCallback(async () => {
    if (reportText == null) return
    await copyReportText(reportText)
  }, [copyReportText, reportText])

  return {
    report,
    reportText,
    summary,
    collecting,
    collect,
    copy,
  }
}
