import { cn } from 'cn'
import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { Panel } from './ui/panel'

export function ResultLog(props: { log: readonly string[]; onClear: () => void; onCopy: () => void }) {
  const empty = props.log.length === 0

  return (
    <Panel
      title="Result log"
      meta={<Badge tone={empty ? 'neutral' : 'sky'}>{props.log.length}</Badge>}
      actions={
        <>
          <ActionButton label="Copy" size="sm" disabled={empty} onClick={props.onCopy} />
          <ActionButton label="Clear" size="sm" disabled={empty} onClick={props.onClear} />
        </>
      }
    >
      <div
        data-testid="log"
        className={cn(
          'max-h-[min(50vh,28rem)] min-h-40 overflow-auto rounded-lg border border-mist-800 bg-mist-950 p-3 font-mono text-xs leading-relaxed',
          'scrollbar-thin scrollbar-gutter-stable scrollbar-thumb-mist-700 scrollbar-track-mist-900',
        )}
      >
        {empty ? (
          <p className="text-mist-500">No events yet. Run an action or collect a verification report.</p>
        ) : (
          <ul className="space-y-1.5">
            {props.log.map((line, index) => (
              <li key={`${index}-${line}`} className={cn('wrap-break-word whitespace-pre-wrap', lineTone(line))}>
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

function lineTone(line: string): string {
  if (line.startsWith('[ok]') || line.startsWith('[probed]')) return 'text-emerald-400'
  if (line.startsWith('[err')) return 'text-rose-400'
  if (line.startsWith('[detail]')) return 'text-sky-300'
  if (line.startsWith('[skip]') || line.startsWith('[pending]')) return 'text-amber-300'
  return 'text-mist-200'
}
