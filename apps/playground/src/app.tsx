import {
  useBackButton,
  useBridge,
  useBridgeState,
  useColorScheme,
  useControl,
  useDialog,
  useFeature,
  useMainButton,
  useSafeArea,
  useSecondaryButton,
} from '@unibridge/react'
import { useMemo, useState } from 'react'

import { ActionsPanel } from './components/actions-panel'
import { CapabilitiesPanel } from './components/capabilities-panel'
import { HostControlsPanel } from './components/host-controls-panel'
import { ReportPanel } from './components/report-panel'
import { ResultLog } from './components/result-log'
import { SessionPanel } from './components/session-panel'
import { Shell } from './components/shell'
import { usePlaygroundLog } from './hooks/use-playground-log'
import { useVerificationReport } from './hooks/use-verification-report'

export function App() {
  const bridge = useBridge()
  const state = useBridgeState()
  const scheme = useColorScheme()
  const launch = state.launch

  const lifecycle = useFeature('lifecycle')
  const haptics = useFeature('haptics')
  const closingConfirmation = useFeature('closingConfirmation')
  const storage = useFeature('storage')
  const cloudStorage = useFeature('cloudStorage')
  const secureStorage = useFeature('secureStorage')
  const safeArea = useSafeArea()
  const dialog = useDialog()
  const mainControl = useControl('mainButton')
  const secondaryControl = useControl('secondaryButton')
  const dialogControl = useControl('dialog')

  const { log, appendLog, clearLog, replaceLog, runAction, copyText } = usePlaygroundLog()
  const [backPresses, setBackPresses] = useState(0)
  const [mainEnabled, setMainEnabled] = useState(true)
  const [secondaryEnabled, setSecondaryEnabled] = useState(false)
  const [mainLabel, setMainLabel] = useState('Main action')

  useBackButton(() => {
    setBackPresses((count) => {
      const next = count + 1
      appendLog(`[ok] backButton pressed (#${next})`)
      return next
    })
  })

  useMainButton(
    mainEnabled
      ? {
          text: mainLabel,
          onClick: () => appendLog(`[ok] mainButton pressed (${mainLabel})`),
        }
      : null,
  )

  useSecondaryButton(
    secondaryEnabled
      ? {
          text: 'Secondary',
          position: 'left',
          onClick: () => appendLog('[ok] secondaryButton pressed'),
        }
      : null,
  )

  const ready = state.status === 'ready'
  const features = useMemo(
    () => ({ lifecycle, storage, cloudStorage, secureStorage, haptics, closingConfirmation }),
    [lifecycle, storage, cloudStorage, secureStorage, haptics, closingConfirmation],
  )
  const controls = useMemo(
    () => ({
      main: { mode: mainControl.mode, visible: mainControl.visible },
      secondary: { mode: secondaryControl.mode, visible: secondaryControl.visible },
      dialog: { mode: dialogControl.mode },
    }),
    [mainControl.mode, mainControl.visible, secondaryControl.mode, secondaryControl.visible, dialogControl.mode],
  )

  const report = useVerificationReport({
    bridge,
    status: state.status,
    platform: state.platform ?? null,
    scheme: scheme ?? null,
    launch: launch ?? null,
    ready,
    safeArea: { source: safeArea.source, total: safeArea.total },
    controls,
    backPresses,
    log,
    features,
    replaceLog,
    appendLog,
  })

  return (
    <Shell
      scheme={scheme}
      status={state.status}
      platform={state.platform}
      collecting={report.collecting}
      summary={report.summary}
      onCollect={() => void report.collect()}
      session={
        <SessionPanel
          state={state}
          scheme={scheme}
          launch={launch}
          safeArea={safeArea}
          backPresses={backPresses}
          mainMode={mainControl.mode}
          mainVisible={mainControl.visible}
          secondaryMode={secondaryControl.mode}
          secondaryVisible={secondaryControl.visible}
          dialogMode={dialogControl.mode}
          onCopyLaunch={() => void copyText('copy launch JSON', JSON.stringify(launch ?? null, null, 2))}
        />
      }
      capabilities={<CapabilitiesPanel bridge={bridge} ready={ready} />}
      hostControls={
        <HostControlsPanel
          mainEnabled={mainEnabled}
          onToggleMain={() => setMainEnabled((value) => !value)}
          onRenameMain={() => setMainLabel((value) => (value === 'Main action' ? 'Confirm' : 'Main action'))}
          onToggleSecondary={() => setSecondaryEnabled((value) => !value)}
          onDialogAlert={() => void runAction('controls.dialog.alert', () => dialog.alert('unibridge controls alert'))}
          onDialogConfirm={() =>
            void runAction('controls.dialog.confirm', async () => {
              const accepted = await dialog.confirm('unibridge controls confirm?')
              appendLog(`[detail] controls.dialog.confirm → ${accepted}`)
            })
          }
        />
      }
      actions={<ActionsPanel runAction={runAction} appendLog={appendLog} />}
      resultLog={<ResultLog log={log} onClear={clearLog} onCopy={() => void copyText('copy log', log.join('\n'))} />}
      report={
        <ReportPanel
          collecting={report.collecting}
          reportText={report.reportText}
          summary={report.summary}
          onCollect={() => void report.collect()}
          onDownload={report.download}
        />
      }
    />
  )
}
