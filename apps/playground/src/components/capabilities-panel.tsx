import type { Bridge, FeatureName } from '@unibridge/core'

import { cn } from 'cn'
import { FEATURE_NAMES, type CapabilityMark } from '../lib/report'
import { Badge } from './ui/badge'
import { Panel, controlGap } from './ui/panel'

export function CapabilitiesPanel(props: { bridge: Bridge; ready: boolean }) {
  const supportedCount = props.ready
    ? FEATURE_NAMES.reduce((count, name) => count + (props.bridge.supports(name) ? 1 : 0), 0)
    : 0

  return (
    <Panel
      title="Capabilities"
      meta={
        <Badge tone={props.ready ? (supportedCount > 0 ? 'emerald' : 'neutral') : 'amber'}>
          {props.ready ? `${supportedCount} / ${FEATURE_NAMES.length}` : 'Connecting…'}
        </Badge>
      }
    >
      <ul
        data-testid="capabilities"
        className={cn('grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]', controlGap)}
      >
        {FEATURE_NAMES.map((name: FeatureName) => {
          const mark: CapabilityMark = props.ready ? (props.bridge.supports(name) ? 'yes' : 'no') : 'pending'
          return (
            <li
              key={name}
              data-testid="capability-tile"
              className={cn(
                'flex min-w-0 items-start gap-2 rounded-lg border px-3 py-2 font-mono text-xs',
                mark === 'yes' &&
                  'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200',
                mark === 'no' &&
                  'border-mist-200 bg-mist-50/60 text-mist-400 dark:border-mist-800/70 dark:bg-mist-950/40 dark:text-mist-500',
                mark === 'pending' &&
                  'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-1 h-2 w-2 shrink-0 rounded-full',
                  mark === 'yes' && 'bg-emerald-500 dark:bg-emerald-400',
                  mark === 'no' && 'bg-mist-300 dark:bg-mist-700',
                  mark === 'pending' && 'bg-amber-400',
                )}
              />
              <span data-testid="capability-label" className="wrap-break-word min-w-0 flex-1">
                {name}: <b className="font-semibold">{mark === 'pending' ? '…' : mark}</b>
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
