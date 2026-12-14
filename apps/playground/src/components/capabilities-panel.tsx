import type { Bridge, FeatureName } from '@unibridge/core'

import { FEATURE_NAMES } from '../report'
import { Panel } from './ui/panel'

export function CapabilitiesPanel(props: { bridge: Bridge; ready: boolean }) {
  return (
    <Panel title="Capabilities">
      <ul data-testid="capabilities" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {FEATURE_NAMES.map((name: FeatureName) => (
          <li
            key={name}
            className="rounded-md bg-mist-50 px-2 py-1 font-mono text-xs text-mist-800 dark:bg-mist-950 dark:text-mist-200"
          >
            {name}: {props.ready ? (props.bridge.supports(name) ? 'yes' : 'no') : '...'}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
