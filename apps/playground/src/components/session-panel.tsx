import type { BridgeState, ColorScheme, LaunchInfo, SafeArea } from '@unibridge/core'

import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { CodeBlock } from './ui/code-block'
import { Panel } from './ui/panel'

export function SessionPanel(props: {
  state: BridgeState
  scheme: ColorScheme | null | undefined
  launch: LaunchInfo | null | undefined
  safeArea: SafeArea
  backPresses: number
  mainMode: string
  mainVisible: boolean
  secondaryMode: string
  secondaryVisible: boolean
  dialogMode: string
  onCopyLaunch: () => void
}) {
  const { state, scheme, launch, safeArea } = props

  return (
    <Panel title="Session">
      <div className="mb-3 flex flex-wrap gap-2">
        <Badge tone="sky">{state.status}</Badge>
        <Badge>{state.platform ?? 'none'}</Badge>
        <Badge tone="neutral">{scheme ?? '-'}</Badge>
      </div>
      <p data-testid="status" className="mb-2 text-sm text-mist-800 dark:text-mist-200">
        status: <b>{state.status}</b> | platform: <b>{state.platform ?? 'none'}</b> | scheme: <b>{scheme ?? '-'}</b>
      </p>
      <p className="mb-1 text-sm text-mist-700 dark:text-mist-300">
        os: <b>{launch?.os ?? '-'}</b> | clientVersion: <b>{launch?.clientVersion ?? '-'}</b> | startParam:{' '}
        <b>{launch?.startParam ?? '-'}</b>
      </p>
      <p className="mb-3 text-sm text-mist-700 dark:text-mist-300">
        extras.vk.client: <b>{launch?.extras?.vk?.client ?? '-'}</b>
      </p>
      {state.error ? (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          error: {state.error.code} — {state.error.message}
        </p>
      ) : null}
      <CodeBlock testId="launch" className="mb-3">
        {JSON.stringify(launch ?? null, null, 2)}
      </CodeBlock>
      <ActionButton label="Copy launch JSON" onClick={props.onCopyLaunch} className="mb-4" />
      <p data-testid="safe-area" className="mb-2 text-sm tabular-nums text-mist-700 dark:text-mist-300">
        safeArea source: <b>{safeArea.source}</b> | total: top={safeArea.total.top} right={safeArea.total.right} bottom=
        {safeArea.total.bottom} left={safeArea.total.left}
      </p>
      <p className="mb-2 text-sm tabular-nums text-mist-700 dark:text-mist-300">back presses: {props.backPresses}</p>
      <p data-testid="controls-mode" className="text-sm text-mist-700 dark:text-mist-300">
        controls: main={props.mainMode}/{props.mainVisible ? 'visible' : 'hidden'} secondary=
        {props.secondaryMode}/{props.secondaryVisible ? 'visible' : 'hidden'} dialog={props.dialogMode}
      </p>
    </Panel>
  )
}
