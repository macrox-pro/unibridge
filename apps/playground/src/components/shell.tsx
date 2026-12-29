import type { ReactNode } from 'react'

import { cn } from 'cn'
import type { ReportSummary } from '../lib/report'
import { PageFrame } from './page-frame'
import { SummaryBadges } from './report-panel'
import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { controlGap, stackGap } from './ui/panel'

export function Shell(props: {
  scheme: string | null | undefined
  status: string
  platform: string | null | undefined
  collecting: boolean
  summary: ReportSummary | null
  hasReport: boolean
  onCollect: () => void
  onCopyReport: () => void
  session: ReactNode
  capabilities: ReactNode
  hostControls: ReactNode
  actions: ReactNode
  resultLog: ReactNode
  report: ReactNode
}) {
  const statusTone = props.status === 'ready' ? 'emerald' : props.status === 'error' ? 'rose' : 'amber'

  return (
    <PageFrame
      scheme={props.scheme}
      headerEnd={
        <div data-testid="status" className={cn('flex flex-wrap items-center', controlGap)}>
          <Badge tone={statusTone}>status: {props.status}</Badge>
          <Badge tone="sky">platform: {props.platform ?? 'none'}</Badge>
          <Badge tone="neutral">color scheme: {props.scheme ?? '-'}</Badge>
        </div>
      }
      footer={
        <div
          data-testid="mobile-report-footer"
          className="sticky bottom-0 z-40 border-t border-mist-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden dark:border-mist-800 dark:bg-mist-950/95"
        >
          <div className={cn('mx-auto flex max-w-7xl flex-col', controlGap)}>
            {props.summary ? <SummaryBadges summary={props.summary} /> : null}
            {props.hasReport ? (
              <div className={cn('flex', controlGap)}>
                <ActionButton
                  testId="collect-report-mobile"
                  label={props.collecting ? 'Refreshing…' : 'Refresh report'}
                  disabled={props.collecting}
                  variant="primary"
                  className="min-w-0 flex-1"
                  onClick={props.onCollect}
                />
                <ActionButton
                  testId="copy-report-mobile"
                  label="Copy report"
                  disabled={props.collecting}
                  className="min-w-0 flex-1"
                  onClick={props.onCopyReport}
                />
              </div>
            ) : (
              <ActionButton
                testId="collect-report-mobile"
                label={props.collecting ? 'Collecting…' : 'Collect report'}
                disabled={props.collecting}
                variant="primary"
                className="w-full"
                onClick={props.onCollect}
              />
            )}
          </div>
        </div>
      }
    >
      <div
        className={cn(
          'grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start',
          'lg:grid-cols-[minmax(0,29rem)_minmax(0,1fr)]',
          stackGap,
        )}
      >
        <div data-testid="playground-sidebar" className={cn('flex min-w-0 flex-col', stackGap)}>
          {props.session}
          {props.capabilities}
        </div>
        <div data-testid="playground-content" className={cn('flex min-w-0 flex-col', stackGap)}>
          {props.hostControls}
          {props.actions}
          <div className="min-w-0">{props.resultLog}</div>
          <div className="min-w-0">{props.report}</div>
        </div>
      </div>
    </PageFrame>
  )
}
