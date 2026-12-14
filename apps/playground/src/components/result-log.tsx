import { ActionButton } from './ui/action-button'
import { CodeBlock } from './ui/code-block'
import { Panel } from './ui/panel'

export function ResultLog(props: { log: readonly string[]; onClear: () => void; onCopy: () => void }) {
  return (
    <Panel title="Result log">
      <div className="mb-3 flex flex-wrap gap-2">
        <ActionButton label="Clear log" onClick={props.onClear} />
        <ActionButton label="Copy log" onClick={props.onCopy} />
      </div>
      <CodeBlock testId="log" tone="dark">
        {props.log.length === 0 ? '(empty)' : props.log.join('\n')}
      </CodeBlock>
    </Panel>
  )
}
