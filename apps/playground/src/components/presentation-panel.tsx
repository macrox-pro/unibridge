import { useBridgeState, useFeature, useFullscreen, useViewport } from '@unibridge/react'
import { useEffect, type ReactNode } from 'react'

import { cn } from 'cn'
import { Badge } from './ui/badge'
import { Panel, controlGap } from './ui/panel'

type ReadingState = 'pending' | 'known' | 'unknown' | 'unsupported'

const STATE_TONE: Record<ReadingState, 'neutral' | 'sky' | 'emerald' | 'amber'> = {
  pending: 'amber',
  known: 'emerald',
  unknown: 'sky',
  unsupported: 'neutral',
}

const STATE_LABEL: Record<ReadingState, string> = {
  pending: 'Pending',
  known: 'Live',
  unknown: 'Unknown',
  unsupported: 'Unsupported',
}

export function PresentationPanel() {
  const { status } = useBridgeState()
  const viewportFeature = useFeature('viewport')
  const fullscreenFeature = useFeature('fullscreen')
  const viewport = useViewport()
  const fullscreen = useFullscreen()

  // The SPA renders after the browser's initial hash scroll; land deep links once mounted.
  useEffect(() => {
    if (window.location.hash === '#viewport-fullscreen') {
      document.getElementById('viewport-fullscreen')?.scrollIntoView()
    }
  }, [])

  const pending = status !== 'ready'
  const viewportState: ReadingState = pending
    ? 'pending'
    : viewport !== undefined
      ? 'known'
      : viewportFeature !== undefined
        ? 'unknown'
        : 'unsupported'
  const fullscreenState: ReadingState = pending
    ? 'pending'
    : fullscreen !== undefined
      ? 'known'
      : fullscreenFeature !== undefined
        ? 'unknown'
        : 'unsupported'

  return (
    <div id="viewport-fullscreen" data-testid="presentation-panel" className="scroll-mt-4">
      <Panel title="Viewport & fullscreen">
        <p className="text-xs text-mist-500 dark:text-mist-400">
          Read-only snapshots from the public <span className="font-mono">useViewport()</span> and{' '}
          <span className="font-mono">useFullscreen()</span> hooks.
        </p>
        <dl className={cn('grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]', controlGap)}>
          <ReadingTile label="Viewport" testId="viewport" state={viewportState}>
            {viewportState === 'known' && viewport ? (
              <>
                <p
                  data-testid="viewport-value"
                  className="font-mono text-sm font-semibold tabular-nums text-mist-950 dark:text-mist-50"
                >
                  {viewport.width} × {viewport.height} CSS px
                </p>
                <p className="text-[11px] text-mist-500 dark:text-mist-400">Visible app viewport width × height.</p>
              </>
            ) : (
              <>
                <p
                  data-testid="viewport-value"
                  className="font-mono text-sm font-semibold text-mist-700 dark:text-mist-200"
                >
                  {STATE_LABEL[viewportState]}
                </p>
                <p className="text-[11px] text-mist-500 dark:text-mist-400">
                  {viewportState === 'pending'
                    ? 'Waiting for the bridge to connect.'
                    : viewportState === 'unknown'
                      ? 'The feature exists, but no complete width and height pair is available.'
                      : 'No viewport source is exposed by this host.'}
                </p>
              </>
            )}
          </ReadingTile>
          <ReadingTile label="Fullscreen" testId="fullscreen" state={fullscreenState}>
            {fullscreenState === 'known' && fullscreen ? (
              <>
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span
                    data-testid="fullscreen-value"
                    className="font-mono text-sm font-semibold text-mist-950 dark:text-mist-50"
                  >
                    {String(fullscreen.fullscreen)}
                  </span>
                  <span data-testid="fullscreen-scope" className="font-mono text-xs text-sky-700 dark:text-sky-300">
                    scope: {fullscreen.scope}
                  </span>
                </p>
                <p className="text-[11px] text-mist-500 dark:text-mist-400">
                  Boolean state scoped to the reporting source.
                </p>
              </>
            ) : (
              <>
                <p
                  data-testid="fullscreen-value"
                  className="font-mono text-sm font-semibold text-mist-700 dark:text-mist-200"
                >
                  {STATE_LABEL[fullscreenState]}
                </p>
                <p className="text-[11px] text-mist-500 dark:text-mist-400">
                  {fullscreenState === 'pending'
                    ? 'Waiting for the bridge to connect.'
                    : fullscreenState === 'unknown'
                      ? 'The feature exists, but the active source is unknown or unavailable.'
                      : 'No fullscreen source is available on this host.'}
                </p>
              </>
            )}
          </ReadingTile>
        </dl>
      </Panel>
    </div>
  )
}

function ReadingTile(props: { label: string; testId: string; state: ReadingState; children: ReactNode }) {
  return (
    <div
      data-testid={`${props.testId}-tile`}
      data-state={props.state}
      className="min-w-0 rounded-lg border border-mist-200/80 bg-mist-50/70 px-3 py-2 dark:border-mist-800/80 dark:bg-mist-950/50"
    >
      <dt className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium tracking-wide text-mist-500 uppercase dark:text-mist-400">
        <span>{props.label}</span>
        <Badge tone={STATE_TONE[props.state]}>{STATE_LABEL[props.state]}</Badge>
      </dt>
      <dd className="mt-1 space-y-1">{props.children}</dd>
    </div>
  )
}
