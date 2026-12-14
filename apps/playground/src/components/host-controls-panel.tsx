import { ControlSlot } from '@unibridge/react'

import { cn } from '../lib/cn'
import { FallbackBackButton } from './fallbacks/fallback-back-button'
import { FallbackMainButton } from './fallbacks/fallback-main-button'
import { FallbackSecondaryButton } from './fallbacks/fallback-secondary-button'
import { ActionButton } from './ui/action-button'
import { Badge } from './ui/badge'
import { Panel, controlGap, panelGap } from './ui/panel'

export function HostControlsPanel(props: {
  backEnabled: boolean
  backMode: string
  backVisible: boolean
  mainEnabled: boolean
  mainMode: string
  mainVisible: boolean
  secondaryMode: string
  secondaryVisible: boolean
  dialogMode: string
  onToggleBack: () => void
  onToggleMain: () => void
  onRenameMain: () => void
  onToggleSecondary: () => void
  onDialogAlert: () => void
  onDialogConfirm: () => void
  onDialogShow: () => void
}) {
  return (
    <Panel title="Host controls">
      <div data-testid="controls-mode" className={cn('flex flex-wrap items-center font-mono text-xs', controlGap)}>
        <Badge tone={props.backMode === 'native' ? 'emerald' : 'amber'}>
          back={props.backMode}/{props.backVisible ? 'visible' : 'hidden'}
        </Badge>
        <Badge tone={props.mainMode === 'native' ? 'emerald' : 'amber'}>
          main={props.mainMode}/{props.mainVisible ? 'visible' : 'hidden'}
        </Badge>
        <Badge tone={props.secondaryMode === 'native' ? 'emerald' : 'amber'}>
          secondary={props.secondaryMode}/{props.secondaryVisible ? 'visible' : 'hidden'}
        </Badge>
        <Badge tone={props.dialogMode === 'native' ? 'emerald' : 'amber'}>dialog={props.dialogMode}</Badge>
      </div>

      <div className={cn('flex flex-col', panelGap)}>
        <div className={cn('flex flex-wrap', controlGap)}>
          <ActionButton
            label="Toggle backButton"
            title={
              props.backEnabled
                ? 'Hide back (Telegram restores the close control)'
                : 'Show back (Telegram replaces the close control)'
            }
            onClick={props.onToggleBack}
          />
          <ActionButton label="Toggle mainButton" onClick={props.onToggleMain} />
          <ActionButton
            label="Rename mainButton"
            disabled={!props.mainEnabled}
            title={props.mainEnabled ? 'Rename mainButton' : 'Enable mainButton first'}
            onClick={props.onRenameMain}
          />
          <ActionButton label="Toggle secondaryButton" onClick={props.onToggleSecondary} />
        </div>

        <div className={cn('flex flex-wrap', controlGap)}>
          <ActionButton label="Dialog alert" onClick={props.onDialogAlert} />
          <ActionButton label="Dialog confirm" onClick={props.onDialogConfirm} />
          <ActionButton label="Dialog show (destructive)" onClick={props.onDialogShow} />
        </div>
      </div>

      <div className={cn('flex flex-wrap items-center empty:hidden', controlGap)}>
        <ControlSlot name="backButton" render={(controlState) => <FallbackBackButton state={controlState} />} />
        <ControlSlot name="mainButton" render={(controlState) => <FallbackMainButton state={controlState} />} />
        <ControlSlot
          name="secondaryButton"
          render={(controlState) => <FallbackSecondaryButton state={controlState} />}
        />
      </div>
    </Panel>
  )
}
