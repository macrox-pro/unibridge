import { cn } from '../lib/cn'
import type { ReportSummary } from '../report'
import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { CodeBlock } from './ui/code-block'
import { Panel } from './ui/panel'

export function ReportPanel(props: {
  collecting: boolean
  reportText: string | null
  summary: ReportSummary | null
  onCollect: () => void
  onDownload: () => void
}) {
  return (
    <Panel title="Verification report" variant="strip">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 max-w-3xl space-y-1">
          <p className="text-sm text-mist-600 dark:text-mist-400">
            Safe probes: lifecycle.ready, storage round-trips, haptics calls, closing confirmation set/unset. Phone, QR,
            location, share, dialogs, links, and looks stay marked needs-human.
          </p>
          <p className="text-xs text-mist-500 dark:text-mist-400">
            Device-local only: the JSON is copied to the clipboard and can be downloaded. It is not uploaded.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <ActionButton
            testId="collect-report"
            label={props.collecting ? 'Collecting…' : 'Collect report'}
            disabled={props.collecting}
            variant="primary"
            onClick={props.onCollect}
          />
          <ActionButton label="Download report" disabled={props.reportText == null} onClick={props.onDownload} />
        </div>
      </div>
      {props.summary ? <SummaryBadges summary={props.summary} className="mb-3" /> : null}
      <CodeBlock testId="report" className="max-h-[min(70vh,36rem)] min-h-48">
        {props.reportText ?? '(not collected)'}
      </CodeBlock>
    </Panel>
  )
}

export function SummaryBadges(props: { summary: ReportSummary; className?: string }) {
  const { summary } = props
  return (
    <div className={cn('flex flex-wrap gap-2', props.className)}>
      <Badge tone="emerald">probed {summary.probed}</Badge>
      <Badge tone="amber">needs-human {summary.needsHuman}</Badge>
      <Badge tone="rose">error {summary.error}</Badge>
      <Badge>unsupported {summary.unsupported}</Badge>
      <Badge tone="sky">pending {summary.pending}</Badge>
    </div>
  )
}
