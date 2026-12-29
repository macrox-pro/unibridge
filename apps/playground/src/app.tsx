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
import { useEffect, useMemo, useRef, useState } from 'react'

import { ActionsPanel } from './components/actions-panel'
import { BridgeError } from './components/bridge-error'
import { BridgeLoading } from './components/bridge-loading'
import { CapabilitiesPanel } from './components/capabilities-panel'
import { HostControlsPanel } from './components/host-controls-panel'
import { HostSwitcher } from './components/host-switcher'
import { PresentationPanel } from './components/presentation-panel'
import { ReportPanel } from './components/report-panel'
import { ResultLog } from './components/result-log'
import { SessionPanel } from './components/session-panel'
import { Shell } from './components/shell'
import { ThemeColorsPanel } from './components/theme-colors-panel'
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
  const backControl = useControl('backButton')
  const mainControl = useControl('mainButton')
  const secondaryControl = useControl('secondaryButton')
  const dialogControl = useControl('dialog')

  const { log, appendLog, clearLog, replaceLog, runAction, copyText } = usePlaygroundLog()
  const [backPresses, setBackPresses] = useState(0)
  // Off by default so Telegram keeps the host close control until Back is toggled on.
  const [backEnabled, setBackEnabled] = useState(false)
  const [mainEnabled, setMainEnabled] = useState(false)
  const [secondaryEnabled, setSecondaryEnabled] = useState(false)
  const [mainLabel, setMainLabel] = useState('Main action')

  useBackButton(() => {
    setBackPresses((count) => count + 1)
  }, backEnabled)

  // The updater above stays pure; logging happens once per counter change in an effect.
  const loggedPress = useRef(0)
  useEffect(() => {
    if (backPresses === 0 || loggedPress.current === backPresses) return
    loggedPress.current = backPresses
    appendLog(`[ok] backButton pressed (#${backPresses})`)
  }, [backPresses, appendLog])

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
      back: { mode: backControl.mode, visible: backControl.visible },
      main: { mode: mainControl.mode, visible: mainControl.visible },
      secondary: { mode: secondaryControl.mode, visible: secondaryControl.visible },
      dialog: { mode: dialogControl.mode },
    }),
    [
      backControl.mode,
      backControl.visible,
      mainControl.mode,
      mainControl.visible,
      secondaryControl.mode,
      secondaryControl.visible,
      dialogControl.mode,
    ],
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
    onCopied: () => dialog.alert('Verification report copied to the clipboard'),
  })

  if (state.status === 'error') {
    return <BridgeError scheme={scheme} error={state.error} />
  }

  if (state.status !== 'ready') {
    return <BridgeLoading scheme={scheme} />
  }

  return (
    <Shell
      scheme={scheme}
      status={state.status}
      platform={state.platform}
      collecting={report.collecting}
      summary={report.summary}
      hasReport={report.reportText != null}
      onCollect={() => void report.collect()}
      onCopyReport={() => void report.copy()}
      session={
        <>
          <HostSwitcher />
          <SessionPanel
            state={state}
            launch={launch}
            safeArea={safeArea}
            backPresses={backPresses}
            onCopyLaunch={() => void copyText('copy launch JSON', JSON.stringify(launch ?? null, null, 2))}
            onCopyUserId={(id) => void copyText('copy user id', id)}
          />
          <PresentationPanel />
          <ThemeColorsPanel />
        </>
      }
      capabilities={<CapabilitiesPanel bridge={bridge} ready={ready} />}
      hostControls={
        <HostControlsPanel
          backEnabled={backEnabled}
          backMode={backControl.mode}
          backVisible={backControl.visible}
          mainEnabled={mainEnabled}
          mainMode={mainControl.mode}
          mainVisible={mainControl.visible}
          secondaryMode={secondaryControl.mode}
          secondaryVisible={secondaryControl.visible}
          dialogMode={dialogControl.mode}
          onToggleBack={() => setBackEnabled((value) => !value)}
          onToggleMain={() => setMainEnabled((value) => !value)}
          onRenameMain={() => setMainLabel((value) => (value === 'Main action' ? 'Confirm' : 'Main action'))}
          onToggleSecondary={() => setSecondaryEnabled((value) => !value)}
          onDialogAlert={() => void runAction('dialog.alert', () => dialog.alert('UNIBRIDGE alert'))}
          onDialogConfirm={() =>
            void runAction('dialog.confirm', async () => {
              const accepted = await dialog.confirm('Confirm this action?')
              appendLog(`[detail] dialog.confirm → ${accepted}`)
            })
          }
          onDialogShow={() =>
            void runAction('dialog.show', async () => {
              const id = await dialog.show({
                title: 'UNIBRIDGE',
                message: 'Choose an action',
                buttons: [
                  { id: 'cancel', style: 'cancel' },
                  { id: 'del', text: 'Delete', style: 'destructive' },
                ],
              })
              appendLog(`[detail] dialog.show → ${id}`)
            })
          }
        />
      }
      actions={<ActionsPanel runAction={runAction} appendLog={appendLog} />}
      resultLog={<ResultLog log={log} onClear={clearLog} onCopy={() => void copyText('copy log', log.join('\n'))} />}
      report={
        <ReportPanel
          collecting={report.collecting}
          report={report.report}
          reportText={report.reportText}
          summary={report.summary}
          onCollect={() => void report.collect()}
          onCopy={() => void report.copy()}
        />
      }
    />
  )
}
