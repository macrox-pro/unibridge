import { useEffect, useState, type ReactNode } from 'react'

import { cn } from 'cn'
import type { ReportSummary } from '../lib/report'
import { BrandWordmark } from './brand-wordmark'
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
  // Keep the pre-paint bootstrap (prefers-color-scheme) until the host scheme is known —
  // otherwise React would briefly strip `.dark` and flash white.
  const [bootDark] = useState(() => document.documentElement.classList.contains('dark'))
  const dark = props.scheme === 'dark' ? true : props.scheme === 'light' ? false : bootDark

  useEffect(() => {
    if (props.scheme !== 'dark' && props.scheme !== 'light') return
    const root = document.documentElement
    const nextDark = props.scheme === 'dark'
    root.classList.toggle('dark', nextDark)
    root.classList.toggle('light', !nextDark)
    root.style.colorScheme = nextDark ? 'dark' : 'light'
  }, [props.scheme])

  const statusTone = props.status === 'ready' ? 'emerald' : props.status === 'error' ? 'rose' : 'amber'

  return (
    <div
      className={cn(
        dark && 'dark',
        'min-h-dvh bg-mist-50 text-mist-950 dark:bg-mist-950 dark:text-mist-50',
        'pt-(--ub-safe-top) pr-(--ub-safe-right) pb-(--ub-safe-bottom) pl-(--ub-safe-left)',
      )}
    >
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-6">
        <header className={cn('mb-5 flex flex-wrap items-center justify-between md:mb-6', controlGap)}>
          <div className={cn('flex min-w-0 items-center', controlGap, 'gap-3')}>
            <img
              // Public assets must respect Vite `base` (Pages: /unibridge/playground/).
              src={`${import.meta.env.BASE_URL}icon-128.png`}
              alt="UNIBRIDGE"
              width={56}
              height={56}
              className="h-12 w-12 shrink-0 rounded-xl border border-mist-200 shadow-xs md:h-14 md:w-14 dark:border-mist-800"
            />
            <div className="min-w-0">
              <h1 className="text-xl tracking-tight md:text-2xl">
                <BrandWordmark />
                <span className="brand-wordmark-suffix"> PLAYGROUND</span>
              </h1>
              <p className="mt-0.5 text-sm text-mist-600 dark:text-mist-400">
                Verification console for Telegram, VK, OK, MAX, and the browser.
              </p>
            </div>
          </div>
          <div data-testid="status" className={cn('flex flex-wrap items-center', controlGap)}>
            <Badge tone={statusTone}>status: {props.status}</Badge>
            <Badge tone="sky">platform: {props.platform ?? 'none'}</Badge>
            <Badge tone="neutral">color scheme: {props.scheme ?? '-'}</Badge>
          </div>
        </header>

        <div className={cn('flex flex-col', stackGap)}>
          <div className={cn('grid grid-cols-1 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:items-start', stackGap)}>
            <div className={cn('flex min-w-0 flex-col', stackGap)}>
              {props.session}
              {props.capabilities}
            </div>
            <div className={cn('flex min-w-0 flex-col', stackGap)}>
              {props.hostControls}
              {props.actions}
            </div>
          </div>

          <div className="min-w-0">{props.resultLog}</div>
          <div className="min-w-0">{props.report}</div>
        </div>
      </div>

      <div className="sticky bottom-0 z-40 border-t border-mist-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden dark:border-mist-800 dark:bg-mist-950/95">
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
    </div>
  )
}
