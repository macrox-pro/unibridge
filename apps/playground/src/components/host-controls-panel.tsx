import { ControlSlot } from '@unibridge/react'

import { cn } from 'cn'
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
            label="Toggle back button"
            title={
              props.backEnabled
                ? 'Hide the back button (Telegram restores the close control)'
                : 'Show the back button (Telegram replaces the close control)'
            }
            onClick={props.onToggleBack}
          />
          <ActionButton label="Toggle main button" onClick={props.onToggleMain} />
          <ActionButton
            label="Rename main button"
            disabled={!props.mainEnabled}
            title={props.mainEnabled ? 'Switch the main button label' : 'Turn the main button on first'}
            onClick={props.onRenameMain}
          />
          <ActionButton label="Toggle secondary button" onClick={props.onToggleSecondary} />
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
