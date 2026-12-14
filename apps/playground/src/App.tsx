import { isUnibridgeError } from '@unibridge/core'
import type { BackState, ButtonState, DialogState } from '@unibridge/core'
import {
  ControlSlot,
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
import { useCallback, useState } from 'react'
import type { CSSProperties } from 'react'

import { FEATURE_NAMES, collectVerificationReport, reportFilename } from './report'

const DEMO_KEY = 'unibridge-demo'
const EXAMPLE_URL = 'https://example.com'

export function App() {
  const bridge = useBridge()
  const state = useBridgeState()
  const scheme = useColorScheme()
  const launch = state.launch

  const lifecycle = useFeature('lifecycle')
  const links = useFeature('links')
  const haptics = useFeature('haptics')
  const closingConfirmation = useFeature('closingConfirmation')
  const storage = useFeature('storage')
  const cloudStorage = useFeature('cloudStorage')
  const secureStorage = useFeature('secureStorage')
  const phone = useFeature('phone')
  const qr = useFeature('qr')
  const share = useFeature('share')
  const location = useFeature('location')
  const safeArea = useSafeArea()
  const dialog = useDialog()
  const mainControl = useControl('mainButton')
  const secondaryControl = useControl('secondaryButton')
  const dialogControl = useControl('dialog')

  const [log, setLog] = useState<string[]>([])
  const [reportText, setReportText] = useState<string | null>(null)
  const [reportName, setReportName] = useState('unibridge-report.json')
  const [collecting, setCollecting] = useState(false)
  const [backPresses, setBackPresses] = useState(0)
  const [mainEnabled, setMainEnabled] = useState(true)
  const [secondaryEnabled, setSecondaryEnabled] = useState(false)
  const [mainLabel, setMainLabel] = useState('Main action')

  useBackButton(() => {
    setBackPresses((count) => {
      const next = count + 1
      setLog((lines) => [`[ok] backButton pressed (#${next})`, ...lines])
      return next
    })
  })

  useMainButton(
    mainEnabled
      ? {
          text: mainLabel,
          onClick: () => setLog((lines) => [`[ok] mainButton pressed (${mainLabel})`, ...lines]),
        }
      : null,
  )

  useSecondaryButton(
    secondaryEnabled
      ? {
          text: 'Secondary',
          position: 'left',
          onClick: () => setLog((lines) => ['[ok] secondaryButton pressed', ...lines]),
        }
      : null,
  )

  const appendLog = useCallback((line: string) => {
    setLog((lines) => [line, ...lines])
  }, [])

  const runAction = useCallback(
    async (label: string, fn: () => void | Promise<void>) => {
      try {
        await fn()
        appendLog(`[ok] ${label}`)
      } catch (error) {
        if (isUnibridgeError(error)) {
          appendLog(`[err ${error.code}] ${label}: ${error.message}`)
        } else {
          appendLog(`[err] ${label}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    },
    [appendLog],
  )

  const copyText = useCallback(
    async (label: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        appendLog(`[ok] ${label}`)
      } catch (error) {
        appendLog(`[err] ${label}: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    [appendLog],
  )

  const ready = state.status === 'ready'

  const collectReport = useCallback(async () => {
    setCollecting(true)
    try {
      const report = await collectVerificationReport(
        {
          status: state.status,
          platform: state.platform ?? null,
          scheme: scheme ?? null,
          launch: launch ?? null,
          ready,
          supports: (name) => bridge.supports(name),
          safeArea: { source: safeArea.source, total: safeArea.total },
          controls: {
            main: { mode: mainControl.mode, visible: mainControl.visible },
            secondary: { mode: secondaryControl.mode, visible: secondaryControl.visible },
            dialog: { mode: dialogControl.mode },
          },
          backPresses,
          log,
        },
        { lifecycle, storage, cloudStorage, secureStorage, haptics, closingConfirmation },
      )
      const text = JSON.stringify(report, null, 2)
      setReportText(text)
      setReportName(reportFilename(report))
      setLog(report.log)
      try {
        await navigator.clipboard.writeText(text)
        setLog((lines) => ['[ok] copy report', ...lines])
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        setLog((lines) => [`[err] copy report: ${message}`, ...lines])
      }
    } finally {
      setCollecting(false)
    }
  }, [
    backPresses,
    bridge,
    closingConfirmation,
    cloudStorage,
    dialogControl.mode,
    haptics,
    launch,
    lifecycle,
    log,
    mainControl.mode,
    mainControl.visible,
    ready,
    safeArea.source,
    safeArea.total,
    scheme,
    secondaryControl.mode,
    secondaryControl.visible,
    secureStorage,
    state.platform,
    state.status,
    storage,
  ])

  return (
    <main style={{ fontFamily: 'system-ui', padding: 16, maxWidth: 640, lineHeight: 1.4 }}>
      <h1>unibridge playground</h1>
      <p>
        Manual verification console. Open this URL from Telegram, VK, OK or MAX. Collect report writes a JSON file on
        this device; it is not uploaded.
      </p>
      <h2>Session</h2>
      <p data-testid="status">
        status: <b>{state.status}</b> | platform: <b>{state.platform ?? 'none'}</b> | scheme: <b>{scheme ?? '-'}</b>
      </p>
      <p>
        os: <b>{launch?.os ?? '-'}</b> | clientVersion: <b>{launch?.clientVersion ?? '-'}</b> | startParam:{' '}
        <b>{launch?.startParam ?? '-'}</b>
      </p>
      <p>
        extras.vk.client: <b>{launch?.extras?.vk?.client ?? '-'}</b>
      </p>
      {state.error && (
        <p role="alert">
          error: {state.error.code} — {state.error.message}
        </p>
      )}
      <pre data-testid="launch" style={{ overflow: 'auto', background: '#f4f4f4', padding: 8 }}>
        {JSON.stringify(launch ?? null, null, 2)}
      </pre>
      <button type="button" onClick={() => void copyText('copy launch JSON', JSON.stringify(launch ?? null, null, 2))}>
        Copy launch JSON
      </button>
      <h2>Capabilities</h2>
      <ul data-testid="capabilities">
        {FEATURE_NAMES.map((name) => (
          <li key={name}>
            {name}: {ready ? (bridge.supports(name) ? 'yes' : 'no') : '...'}
          </li>
        ))}
      </ul>
      <p data-testid="safe-area">
        safeArea source: <b>{safeArea.source}</b> | total: top={safeArea.total.top} right={safeArea.total.right} bottom=
        {safeArea.total.bottom} left={safeArea.total.left}
      </p>
      <p>back presses: {backPresses}</p>
      <p data-testid="controls-mode">
        controls: main={mainControl.mode}/{mainControl.visible ? 'visible' : 'hidden'} secondary=
        {secondaryControl.mode}/{secondaryControl.visible ? 'visible' : 'hidden'} dialog={dialogControl.mode}
      </p>
      <h2>Host controls</h2>
      <ActionButton label="Toggle mainButton" disabled={false} onClick={() => setMainEnabled((value) => !value)} />
      <ActionButton
        label="Rename mainButton"
        disabled={!mainEnabled}
        onClick={() => setMainLabel((value) => (value === 'Main action' ? 'Confirm' : 'Main action'))}
      />
      <ActionButton
        label="Toggle secondaryButton"
        disabled={false}
        onClick={() => setSecondaryEnabled((value) => !value)}
      />
      <ActionButton
        label="Controls dialog alert"
        disabled={false}
        onClick={() => void runAction('controls.dialog.alert', () => dialog.alert('unibridge controls alert'))}
      />
      <ActionButton
        label="Controls dialog confirm"
        disabled={false}
        onClick={() =>
          void runAction('controls.dialog.confirm', async () => {
            const accepted = await dialog.confirm('unibridge controls confirm?')
            appendLog(`[detail] controls.dialog.confirm → ${accepted}`)
          })
        }
      />
      <ControlSlot name="backButton" render={(controlState) => <FallbackBackButton state={controlState} />} />
      <ControlSlot name="mainButton" render={(controlState) => <FallbackMainButton state={controlState} />} />
      <ControlSlot name="secondaryButton" render={(controlState) => <FallbackSecondaryButton state={controlState} />} />
      <h2>Actions</h2>
      <p style={{ fontSize: 14, color: '#555' }}>Disabled buttons mean the feature is unsupported on this host.</p>
      <h3>Lifecycle and links</h3>
      <ActionButton
        label="Ready"
        disabled={!lifecycle}
        onClick={() => void runAction('lifecycle.ready', () => lifecycle!.ready())}
      />
      <ActionButton
        label="Close"
        disabled={!lifecycle}
        onClick={() => void runAction('lifecycle.close', () => lifecycle!.close())}
      />
      <ActionButton
        label="Open link"
        disabled={!links}
        onClick={() => void runAction('links.openLink', () => links!.openLink(EXAMPLE_URL))}
      />
      <ActionButton
        label="Open with tryInstantView"
        disabled={!links}
        onClick={() =>
          void runAction('links.openLink tryInstantView', () =>
            links!.openLink(EXAMPLE_URL, { telegram: { tryInstantView: true } }),
          )
        }
      />
      <h3>Haptics, back, closing</h3>
      <ActionButton
        label="Haptic impact"
        disabled={!haptics}
        onClick={() => void runAction('haptics.impact', () => haptics!.impact('medium'))}
      />
      <ActionButton
        label="Haptic notification"
        disabled={!haptics}
        onClick={() => void runAction('haptics.notification', () => haptics!.notification('success'))}
      />
      <ActionButton
        label="Haptic selection"
        disabled={!haptics}
        onClick={() => void runAction('haptics.selection', () => haptics!.selection())}
      />
      <ActionButton
        label="Haptic impact (MAX fallback)"
        disabled={!haptics}
        onClick={() =>
          void runAction('haptics.impact disableVibrationFallback', () =>
            haptics!.impact('light', { max: { disableVibrationFallback: true } }),
          )
        }
      />
      <ActionButton
        label="Enable closing confirmation"
        disabled={!closingConfirmation}
        onClick={() => void runAction('closingConfirmation.set(true)', () => closingConfirmation!.set(true))}
      />
      <ActionButton
        label="Disable closing confirmation"
        disabled={!closingConfirmation}
        onClick={() => void runAction('closingConfirmation.set(false)', () => closingConfirmation!.set(false))}
      />
      <h3>Storage</h3>
      <StorageButtons name="storage" feature={storage} runAction={runAction} appendLog={appendLog} />
      <StorageButtons name="cloudStorage" feature={cloudStorage} runAction={runAction} appendLog={appendLog} />
      <StorageButtons name="secureStorage" feature={secureStorage} runAction={runAction} appendLog={appendLog} />
      <h3>Phone, dialog, QR, share, location</h3>
      <ActionButton
        label="Request phone"
        disabled={!phone}
        onClick={() =>
          void runAction('phone.request', async () => {
            const result = await phone!.request()
            appendLog(`[detail] phone.request → ${JSON.stringify(result)}`)
          })
        }
      />
      <ActionButton
        label="Dialog alert"
        disabled={false}
        onClick={() => void runAction('dialog.alert', () => dialog.alert('unibridge alert'))}
      />
      <ActionButton
        label="Dialog confirm"
        disabled={false}
        onClick={() =>
          void runAction('dialog.confirm', async () => {
            const accepted = await dialog.confirm('unibridge confirm?')
            appendLog(`[detail] dialog.confirm → ${accepted}`)
          })
        }
      />
      <ActionButton
        label="Dialog show (destructive)"
        disabled={false}
        onClick={() =>
          void runAction('dialog.show', async () => {
            const id = await dialog.show({
              title: 'unibridge',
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
      <ActionButton
        label="QR scan"
        disabled={!qr}
        onClick={() =>
          void runAction('qr.scan', async () => {
            const text = await qr!.scan({ hint: 'unibridge' })
            appendLog(`[detail] qr.scan → ${text}`)
          })
        }
      />
      <ActionButton
        label="QR scan (MAX camera only)"
        disabled={!qr}
        onClick={() =>
          void runAction('qr.scan fileSelect=false', async () => {
            const text = await qr!.scan({ max: { fileSelect: false } })
            appendLog(`[detail] qr.scan fileSelect=false → ${text}`)
          })
        }
      />
      <ActionButton
        label="Share link+text"
        disabled={!share}
        onClick={() => void runAction('share', () => share!.share({ link: EXAMPLE_URL, text: 'unibridge demo' }))}
      />
      <ActionButton
        label="Get location"
        disabled={!location}
        onClick={() =>
          void runAction('location.get', async () => {
            const fix = await location!.get()
            appendLog(
              `[detail] location.get → lat=${fix.lat} lng=${fix.lng}${fix.accuracy !== undefined ? ` accuracy=${fix.accuracy}` : ''}`,
            )
          })
        }
      />
      <h2>Result log</h2>
      <button type="button" onClick={() => setLog([])}>
        Clear log
      </button>{' '}
      <button type="button" onClick={() => void copyText('copy log', log.join('\n'))}>
        Copy log
      </button>
      <pre
        data-testid="log"
        style={{ overflow: 'auto', background: '#111', color: '#eee', padding: 8, minHeight: 120 }}
      >
        {log.length === 0 ? '(empty)' : log.join('\n')}
      </pre>
      <h2>Verification report</h2>
      <p style={{ fontSize: 14, color: '#555' }}>
        Safe probes: lifecycle.ready, storage round-trips, haptics calls, closing confirmation set/unset. Phone, QR,
        location, share, dialogs, links, and looks stay marked needs-human.
      </p>
      <button type="button" data-testid="collect-report" disabled={collecting} onClick={() => void collectReport()}>
        {collecting ? 'Collecting…' : 'Collect report'}
      </button>{' '}
      <button type="button" disabled={reportText == null} onClick={() => downloadReport(reportName, reportText ?? '')}>
        Download report
      </button>
      <pre data-testid="report" style={{ overflow: 'auto', background: '#f4f4f4', padding: 8, minHeight: 80 }}>
        {reportText ?? '(not collected)'}
      </pre>
    </main>
  )
}

function downloadReport(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function FallbackBackButton(props: { state: BackState }) {
  return (
    <div style={{ margin: '8px 0' }}>
      <button type="button" data-testid="fallback-back" onClick={props.state.press}>
        ← Back (fallback)
      </button>
    </div>
  )
}

function FallbackMainButton(props: { state: ButtonState }) {
  return (
    <div style={{ margin: '8px 0' }}>
      <button
        type="button"
        data-testid="fallback-main"
        disabled={props.state.disabled || props.state.loading}
        onClick={props.state.press}
        style={{
          background: props.state.color ?? '#2481cc',
          color: props.state.textColor ?? '#fff',
          padding: '8px 16px',
        }}
      >
        {props.state.loading ? '…' : props.state.text} (fallback)
      </button>
    </div>
  )
}

function FallbackSecondaryButton(props: { state: ButtonState }) {
  return (
    <div style={{ margin: '8px 0' }}>
      <button
        type="button"
        data-testid="fallback-secondary"
        disabled={props.state.disabled || props.state.loading}
        onClick={props.state.press}
      >
        {props.state.text} (fallback)
      </button>
    </div>
  )
}

export function FallbackDialog(props: DialogState) {
  const current = props.current
  if (!current) return null
  if (current.kind === 'alert') {
    return (
      <div data-testid="fallback-dialog" style={dialogOverlayStyle}>
        <p>{current.message}</p>
        <button type="button" onClick={() => current.resolve()}>
          OK
        </button>
      </div>
    )
  }
  if (current.kind === 'confirm') {
    return (
      <div data-testid="fallback-dialog" style={dialogOverlayStyle}>
        <p>{current.message}</p>
        <button type="button" onClick={() => current.resolve(false)}>
          Cancel
        </button>{' '}
        <button type="button" onClick={() => current.resolve(true)}>
          OK
        </button>
      </div>
    )
  }
  return (
    <div data-testid="fallback-dialog" style={dialogOverlayStyle}>
      {current.request.title ? <h3>{current.request.title}</h3> : null}
      <p>{current.request.message}</p>
      {(current.request.buttons ?? [{ id: 'ok', text: 'OK' }]).map((button) => (
        <button key={button.id} type="button" onClick={() => current.resolve(button.id)} style={{ marginRight: 8 }}>
          {button.text ?? button.style ?? button.id}
        </button>
      ))}
    </div>
  )
}

const dialogOverlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.45)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#111',
  zIndex: 1000,
}

function ActionButton(props: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <>
      <button
        type="button"
        disabled={props.disabled}
        onClick={props.onClick}
        title={props.disabled ? 'unsupported' : props.label}
      >
        {props.label}
        {props.disabled ? ' (unsupported)' : ''}
      </button>{' '}
    </>
  )
}

function StorageButtons(props: {
  name: 'storage' | 'cloudStorage' | 'secureStorage'
  feature: ReturnType<typeof useFeature<'storage'>>
  runAction: (label: string, fn: () => void | Promise<void>) => Promise<void>
  appendLog: (line: string) => void
}) {
  const { name, feature, runAction, appendLog } = props
  return (
    <p>
      <b>{name}</b>:{' '}
      <ActionButton
        label="Set"
        disabled={!feature}
        onClick={() =>
          void runAction(`${name}.set`, async () => {
            await feature!.set(DEMO_KEY, String(Date.now()))
          })
        }
      />
      <ActionButton
        label="Get"
        disabled={!feature}
        onClick={() =>
          void runAction(`${name}.get`, async () => {
            const value = await feature!.get(DEMO_KEY)
            appendLog(`[detail] ${name}.get → ${JSON.stringify(value)}`)
          })
        }
      />
      <ActionButton
        label="Remove"
        disabled={!feature}
        onClick={() => void runAction(`${name}.remove`, async () => feature!.remove(DEMO_KEY))}
      />
    </p>
  )
}
