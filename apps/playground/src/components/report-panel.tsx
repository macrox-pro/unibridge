import { cn } from 'cn'
import type { CheckDisposition, ReportCheck, ReportSummary, VerificationReport } from '../lib/report'
import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { CodeBlock } from './ui/code-block'
import { Panel, controlGap, panelGap } from './ui/panel'
import { useMemo, useState, type ReactNode } from 'react'

type Filter = 'all' | CheckDisposition
type ReportTab = 'checks' | 'json'

const DISPOSITION_ORDER: Record<CheckDisposition, number> = {
  error: 0,
  'needs-human': 1,
  probed: 2,
  pending: 3,
  unsupported: 4,
}

export function ReportPanel(props: {
  collecting: boolean
  report: VerificationReport | null
  reportText: string | null
  summary: ReportSummary | null
  onCollect: () => void
  onCopy: () => void
}) {
  const [tab, setTab] = useState<ReportTab>('checks')
  const [filter, setFilter] = useState<Filter>('all')

  const checks = useMemo(() => {
    if (!props.report) return []
    const items =
      filter === 'all' ? props.report.checks : props.report.checks.filter((check) => check.disposition === filter)
    return items.toSorted((a, b) => DISPOSITION_ORDER[a.disposition] - DISPOSITION_ORDER[b.disposition])
  }, [filter, props.report])

  return (
    <Panel
      title="Verification report"
      meta={
        <div
          role="tablist"
          aria-label="Verification report view"
          className="inline-flex rounded-lg border border-mist-200 bg-mist-100/80 p-0.5 dark:border-mist-800 dark:bg-mist-950"
        >
          <TabButton
            id="report-tab-checks"
            controls="report-panel-checks"
            active={tab === 'checks'}
            onClick={() => setTab('checks')}
          >
            Checks
          </TabButton>
          <TabButton
            id="report-tab-json"
            controls="report-panel-json"
            active={tab === 'json'}
            onClick={() => setTab('json')}
          >
            Raw JSON
          </TabButton>
        </div>
      }
      actions={
        <>
          <ActionButton
            testId="collect-report"
            label={
              props.collecting
                ? props.report
                  ? 'Refreshing…'
                  : 'Collecting…'
                : props.report
                  ? 'Refresh report'
                  : 'Collect report'
            }
            disabled={props.collecting}
            variant="primary"
            onClick={props.onCollect}
          />
          <ActionButton
            label="Copy report"
            disabled={props.reportText == null}
            title={props.reportText == null ? 'Collect a report first' : 'Copy report JSON to clipboard'}
            onClick={props.onCopy}
          />
        </>
      }
    >
      <p className="text-sm text-mist-600 dark:text-mist-400">
        Collects automatic checks for lifecycle, storage, haptics, and closing confirmation. Checks that need you to
        look at the host stay marked <span className="font-medium text-amber-700 dark:text-amber-300">needs-human</span>
        . The report stays on this device.
      </p>

      <div id="report-panel-checks" aria-labelledby="report-tab-checks" role="tabpanel" hidden={tab !== 'checks'}>
        {props.summary ? (
          <div className={cn('flex flex-col', panelGap)}>
            <div className={cn('flex flex-wrap items-center', controlGap)}>
              <FilterPill active={filter === 'all'} onClick={() => setFilter('all')}>
                all {props.summary.total}
              </FilterPill>
              <FilterPill active={filter === 'error'} tone="rose" onClick={() => setFilter('error')}>
                error {props.summary.error}
              </FilterPill>
              <FilterPill active={filter === 'needs-human'} tone="amber" onClick={() => setFilter('needs-human')}>
                needs-human {props.summary.needsHuman}
              </FilterPill>
              <FilterPill active={filter === 'probed'} tone="emerald" onClick={() => setFilter('probed')}>
                probed {props.summary.probed}
              </FilterPill>
              <FilterPill active={filter === 'unsupported'} onClick={() => setFilter('unsupported')}>
                unsupported {props.summary.unsupported}
              </FilterPill>
              {props.summary.pending > 0 ? (
                <FilterPill active={filter === 'pending'} tone="sky" onClick={() => setFilter('pending')}>
                  pending {props.summary.pending}
                </FilterPill>
              ) : null}
            </div>

            <ul className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3', controlGap)}>
              {checks.map((check) => (
                <CheckCard key={check.id} check={check} />
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-mist-300 bg-mist-50/60 px-4 py-6 text-center text-sm text-mist-500 dark:border-mist-800 dark:bg-mist-950/40 dark:text-mist-400">
            Press <b className="font-medium text-mist-800 dark:text-mist-200">Collect report</b> to run the automatic
            checks.
          </div>
        )}
      </div>

      <div id="report-panel-json" aria-labelledby="report-tab-json" role="tabpanel" hidden={tab !== 'json'}>
        <CodeBlock testId="report" className="max-h-[min(65vh,34rem)] min-h-40">
          {props.reportText ?? 'No report yet'}
        </CodeBlock>
      </div>
    </Panel>
  )
}

export function SummaryBadges(props: { summary: ReportSummary; className?: string }) {
  const { summary } = props
  return (
    <div className={cn('flex flex-wrap', controlGap, props.className)}>
      <Badge tone="emerald">probed {summary.probed}</Badge>
      <Badge tone="amber">needs-human {summary.needsHuman}</Badge>
      {summary.error > 0 ? <Badge tone="rose">error {summary.error}</Badge> : null}
      <Badge>unsupported {summary.unsupported}</Badge>
      {summary.pending > 0 ? <Badge tone="sky">pending {summary.pending}</Badge> : null}
    </div>
  )
}

function TabButton(props: { id: string; controls: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      id={props.id}
      aria-controls={props.controls}
      aria-selected={props.active}
      onClick={props.onClick}
      className={cn(
        'cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400',
        props.active
          ? 'bg-white text-mist-950 shadow-xs dark:bg-mist-800 dark:text-mist-50'
          : 'text-mist-600 hover:text-mist-900 dark:text-mist-400 dark:hover:text-mist-200',
      )}
    >
      {props.children}
    </button>
  )
}

function FilterPill(props: {
  active: boolean
  tone?: 'neutral' | 'sky' | 'emerald' | 'amber' | 'rose'
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400',
        props.active
          ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-mist-950'
          : cn(
              'border-mist-200 bg-mist-50 text-mist-700 hover:bg-mist-100 dark:border-mist-800 dark:bg-mist-950 dark:text-mist-300 dark:hover:bg-mist-800',
              props.tone === 'emerald' && 'text-emerald-700 dark:text-emerald-300',
              props.tone === 'amber' && 'text-amber-800 dark:text-amber-300',
              props.tone === 'rose' && 'text-rose-700 dark:text-rose-300',
              props.tone === 'sky' && 'text-sky-700 dark:text-sky-300',
            ),
      )}
    >
      {props.children}
    </button>
  )
}

function CheckCard(props: { check: ReportCheck }) {
  const { check } = props
  const tone =
    check.disposition === 'probed'
      ? 'emerald'
      : check.disposition === 'needs-human'
        ? 'amber'
        : check.disposition === 'error'
          ? 'rose'
          : check.disposition === 'pending'
            ? 'sky'
            : 'neutral'

  return (
    <li className="rounded-lg border border-mist-200 bg-mist-50/70 px-3 py-2 dark:border-mist-800 dark:bg-mist-950/50">
      <div className={cn('mb-1 flex items-center justify-between', controlGap)}>
        <span className="truncate font-mono text-xs font-semibold text-mist-900 dark:text-mist-100">{check.id}</span>
        <Badge tone={tone} className="shrink-0">
          {check.disposition}
        </Badge>
      </div>
      <p className="text-xs text-mist-600 dark:text-mist-400">{check.detail}</p>
    </li>
  )
}
