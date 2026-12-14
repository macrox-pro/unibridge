import { ControlSlot } from '@unibridge/react'

import { FallbackBackButton } from './fallbacks/fallback-back-button'
import { FallbackMainButton } from './fallbacks/fallback-main-button'
import { FallbackSecondaryButton } from './fallbacks/fallback-secondary-button'
import { ActionButton } from './ui/action-button'
import { Panel } from './ui/panel'

export function HostControlsPanel(props: {
  mainEnabled: boolean
  onToggleMain: () => void
  onRenameMain: () => void
  onToggleSecondary: () => void
  onDialogAlert: () => void
  onDialogConfirm: () => void
}) {
  return (
    <Panel title="Host controls">
      <div className="mb-3 flex flex-wrap gap-2">
        <ActionButton label="Toggle mainButton" onClick={props.onToggleMain} />
        <ActionButton label="Rename mainButton" disabled={!props.mainEnabled} onClick={props.onRenameMain} />
        <ActionButton label="Toggle secondaryButton" onClick={props.onToggleSecondary} />
        <ActionButton label="Controls dialog alert" onClick={props.onDialogAlert} />
        <ActionButton label="Controls dialog confirm" onClick={props.onDialogConfirm} />
      </div>
      <ControlSlot name="backButton" render={(controlState) => <FallbackBackButton state={controlState} />} />
      <ControlSlot name="mainButton" render={(controlState) => <FallbackMainButton state={controlState} />} />
      <ControlSlot name="secondaryButton" render={(controlState) => <FallbackSecondaryButton state={controlState} />} />
    </Panel>
  )
}
