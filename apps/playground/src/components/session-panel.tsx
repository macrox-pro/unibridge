import type { BridgeState, LaunchInfo, SafeArea } from '@unibridge/core'

import { SessionUserPlaque } from './session-user-plaque'
import { ActionButton } from './ui/action-button'
import { CodeBlock } from './ui/code-block'
import { Panel, controlGap } from './ui/panel'
import { cn } from 'cn'

export function SessionPanel(props: {
  state: BridgeState
  launch: LaunchInfo | null | undefined
  safeArea: SafeArea
  backPresses: number
  onCopyLaunch: () => void
  onCopyUserId: (id: string) => void
}) {
  const { state, launch, safeArea } = props
  const { top, right, bottom, left } = safeArea.total
  const hasNonZeroInsets = top > 0 || right > 0 || bottom > 0 || left > 0

  return (
    <Panel title="Session" actions={<ActionButton label="Copy launch JSON" size="sm" onClick={props.onCopyLaunch} />}>
      {state.error ? (
        <p
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          error: {state.error.code} — {state.error.message}
        </p>
      ) : null}

      {/* Remount per user so the photo-error flag cannot leak between users. */}
      <SessionUserPlaque key={launch?.user?.id ?? 'none'} user={launch?.user} onCopyId={props.onCopyUserId} />

      <dl className={cn('grid grid-cols-2 text-xs', controlGap)}>
        <MetaCell label="OS" value={launch?.os ?? '-'} />
        <MetaCell label="Client" value={launch?.clientVersion ?? '-'} />
        <MetaCell label="Start param" value={launch?.startParam ?? '-'} />
        <MetaCell label="Back presses" value={String(props.backPresses)} />
        {launch?.extras?.vk?.client ? <MetaCell label="VK client" value={launch.extras.vk.client} /> : null}
      </dl>

      <div
        data-testid="safe-area"
        className="rounded-lg border border-mist-200 bg-mist-50 px-3 py-2 text-xs tabular-nums text-mist-700 dark:border-mist-800 dark:bg-mist-950/60 dark:text-mist-300"
      >
        <span className="font-medium text-mist-500 dark:text-mist-400">Safe area</span>{' '}
        <span className="font-semibold text-mist-900 dark:text-mist-100">{safeArea.source}</span>
        {' · '}
        <span className={hasNonZeroInsets ? 'font-medium text-sky-700 dark:text-sky-300' : ''}>
          top={top} right={right} bottom={bottom} left={left}
        </span>
      </div>

      <CodeBlock testId="launch" className="max-h-56">
        {JSON.stringify(launch ?? null, null, 2)}
      </CodeBlock>
    </Panel>
  )
}

function MetaCell(props: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-mist-200/80 bg-mist-50/70 px-3 py-2 dark:border-mist-800/80 dark:bg-mist-950/50">
      <dt className="text-[11px] leading-none text-mist-500 dark:text-mist-400">{props.label}</dt>
      <dd className="mt-1 truncate font-mono text-xs font-medium tabular-nums text-mist-900 dark:text-mist-100">
        {props.value}
      </dd>
    </div>
  )
}
