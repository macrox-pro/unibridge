import type { FeatureMap, StorageFeature } from '@unibridge/core'
import { useBridgeState, useFeature } from '@unibridge/react'
import { useState, type ReactNode } from 'react'

import { cn } from 'cn'
import { ActionButton } from './ui/action-button'
import { Panel, controlGap, panelGap } from './ui/panel'

const DEMO_KEY = 'unibridge-demo'
const EXAMPLE_URL = 'https://example.com'
const UNSUPPORTED = 'Not available on this host'

export function ActionsPanel(props: {
  runAction: (label: string, fn: () => void | Promise<void>) => Promise<void>
  appendLog: (line: string) => void
}) {
  const { runAction, appendLog } = props
  const { platform } = useBridgeState()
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
  const fullscreen = useFeature('fullscreen')

  return (
    <Panel
      title="Actions"
      meta={
        <span className="text-xs text-mist-500 dark:text-mist-400">
          Disabled means the host does not offer that feature. Extra options appear only on the matching host.
        </span>
      }
    >
      <div className={cn('flex flex-col', panelGap)}>
        <Section title="Lifecycle and links">
          <ActionButton
            label="Ready"
            disabled={!lifecycle}
            title={!lifecycle ? UNSUPPORTED : undefined}
            onClick={() => void runAction('lifecycle.ready', () => lifecycle!.ready())}
          />
          <ActionButton
            label="Close"
            disabled={!lifecycle}
            title={!lifecycle ? UNSUPPORTED : undefined}
            onClick={() => void runAction('lifecycle.close', () => lifecycle!.close())}
          />
          <ActionButton
            label="Open link"
            disabled={!links}
            title={!links ? UNSUPPORTED : undefined}
            onClick={() => void runAction('links.openLink', () => links!.openLink(EXAMPLE_URL))}
          />
          {platform === 'telegram' ? (
            <ActionButton
              label="Open with Instant View"
              disabled={!links}
              title={!links ? UNSUPPORTED : undefined}
              onClick={() =>
                void runAction('links.openLink tryInstantView', () =>
                  links!.openLink(EXAMPLE_URL, { telegram: { tryInstantView: true } }),
                )
              }
            />
          ) : null}
        </Section>

        <Section title="Fullscreen">
          <ActionButton
            label="Enter fullscreen"
            disabled={!fullscreen?.request}
            title={!fullscreen?.request ? UNSUPPORTED : undefined}
            onClick={() => void runAction('fullscreen.request', () => fullscreen!.request!())}
          />
          <ActionButton
            label="Exit fullscreen"
            disabled={!fullscreen?.exit}
            title={!fullscreen?.exit ? UNSUPPORTED : undefined}
            onClick={() => void runAction('fullscreen.exit', () => fullscreen!.exit!())}
          />
          <p className="text-xs text-mist-500 dark:text-mist-400">
            Browser fullscreen must be requested directly from this click. Host placement may be read-only.
          </p>
        </Section>

        <Section title="Haptics and closing">
          <ActionButton
            label="Haptic impact"
            disabled={!haptics}
            title={!haptics ? UNSUPPORTED : undefined}
            onClick={() => void runAction('haptics.impact', () => haptics!.impact('medium'))}
          />
          <ActionButton
            label="Haptic notification"
            disabled={!haptics}
            title={!haptics ? UNSUPPORTED : undefined}
            onClick={() => void runAction('haptics.notification', () => haptics!.notification('success'))}
          />
          <ActionButton
            label="Haptic selection"
            disabled={!haptics}
            title={!haptics ? UNSUPPORTED : undefined}
            onClick={() => void runAction('haptics.selection', () => haptics!.selection())}
          />
          {platform === 'max' ? (
            <ActionButton
              label="Haptic impact without vibration fallback"
              disabled={!haptics}
              title={!haptics ? UNSUPPORTED : undefined}
              onClick={() =>
                void runAction('haptics.impact disableVibrationFallback', () =>
                  haptics!.impact('light', { max: { disableVibrationFallback: true } }),
                )
              }
            />
          ) : null}
          <ActionButton
            label="Enable closing confirmation"
            disabled={!closingConfirmation}
            title={!closingConfirmation ? UNSUPPORTED : undefined}
            onClick={() => void runAction('closingConfirmation.set(true)', () => closingConfirmation!.set(true))}
          />
          <ActionButton
            label="Disable closing confirmation"
            disabled={!closingConfirmation}
            title={!closingConfirmation ? UNSUPPORTED : undefined}
            onClick={() => void runAction('closingConfirmation.set(false)', () => closingConfirmation!.set(false))}
          />
        </Section>

        <Section title="Storage" stack>
          <p className="text-xs text-mist-500 dark:text-mist-400">
            Demo key <span className="font-mono text-mist-700 dark:text-mist-300">{DEMO_KEY}</span>. Each store shows
            the last Set, Get, or Remove result.
          </p>
          <StorageRow name="storage" feature={storage} runAction={runAction} appendLog={appendLog} />
          <StorageRow name="cloudStorage" feature={cloudStorage} runAction={runAction} appendLog={appendLog} />
          <StorageRow name="secureStorage" feature={secureStorage} runAction={runAction} appendLog={appendLog} />
        </Section>

        <Section title="Phone, QR, share, location">
          <ActionButton
            label="Request phone"
            disabled={!phone}
            title={!phone ? UNSUPPORTED : undefined}
            onClick={() =>
              void runAction('phone.request', async () => {
                const result = await phone!.request()
                appendLog(`[detail] phone.request → ${JSON.stringify(result)}`)
              })
            }
          />
          <ActionButton
            label="Scan QR code"
            disabled={!qr}
            title={!qr ? UNSUPPORTED : undefined}
            onClick={() =>
              void runAction('qr.scan', async () => {
                const text = await qr!.scan({ hint: 'unibridge' })
                appendLog(`[detail] qr.scan → ${text}`)
              })
            }
          />
          <ActionButton
            label="Share link and text"
            disabled={!share}
            title={!share ? UNSUPPORTED : undefined}
            onClick={() => void runAction('share', () => share!.share({ link: EXAMPLE_URL, text: 'unibridge demo' }))}
          />
          <ActionButton
            label="Get location"
            disabled={!location}
            title={!location ? UNSUPPORTED : undefined}
            onClick={() =>
              void runAction('location.get', async () => {
                const fix = await location!.get()
                appendLog(
                  `[detail] location.get → lat=${fix.lat} lng=${fix.lng}${fix.accuracy !== undefined ? ` accuracy=${fix.accuracy}` : ''}`,
                )
              })
            }
          />
        </Section>
      </div>
    </Panel>
  )
}

function Section(props: { title: string; stack?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex flex-col', controlGap)}>
      <h3 className="text-xs font-semibold tracking-wide text-mist-500 uppercase dark:text-mist-400">{props.title}</h3>
      <div className={cn(props.stack ? 'flex flex-col' : 'flex flex-wrap', controlGap)}>{props.children}</div>
    </div>
  )
}

type StorageAction = 'set' | 'get' | 'remove'

/** Last successful action on this card; `value` is the string or `undefined` when absent. */
type StorageSnapshot = { action: StorageAction; value: string | undefined }

function toStoredValue(raw: string | null | undefined): string | undefined {
  if (raw == null || raw === '') return undefined
  return raw
}

function StorageRow(props: {
  name: 'storage' | 'cloudStorage' | 'secureStorage'
  feature: FeatureMap['storage'] | undefined
  runAction: (label: string, fn: () => void | Promise<void>) => Promise<void>
  appendLog: (line: string) => void
}) {
  const { name, feature, runAction, appendLog } = props
  const [snapshot, setSnapshot] = useState<StorageSnapshot | null>(null)
  const title = !feature ? UNSUPPORTED : undefined

  return (
    <div
      data-testid={`storage-row-${name}`}
      className={cn(
        'flex w-full flex-col rounded-lg border border-mist-200/80 bg-mist-50/50 px-3 py-2 dark:border-mist-800/80 dark:bg-mist-950/40',
        controlGap,
      )}
    >
      <div className={cn('flex flex-wrap items-center justify-between', controlGap)}>
        <span className="font-mono text-xs font-medium text-mist-800 dark:text-mist-200">{name}</span>
        <div className={cn('flex flex-wrap', controlGap)}>
          <ActionButton
            label="Set"
            size="sm"
            disabled={!feature}
            title={title}
            onClick={() =>
              void runAction(`${name}.set`, async () => {
                const next = String(Date.now())
                await feature!.set(DEMO_KEY, next)
                setSnapshot({ action: 'set', value: next })
                appendLog(`[detail] ${name}.set wrote ${DEMO_KEY}=${JSON.stringify(next)}`)
              })
            }
          />
          <ActionButton
            label="Get"
            size="sm"
            disabled={!feature}
            title={title}
            onClick={() =>
              void runAction(`${name}.get`, async () => {
                const got = toStoredValue(await feature!.get(DEMO_KEY))
                setSnapshot({ action: 'get', value: got })
                appendLog(
                  `[detail] ${name}.get read ${DEMO_KEY} → ${got === undefined ? 'undefined' : JSON.stringify(got)}`,
                )
              })
            }
          />
          <ActionButton
            label="Remove"
            size="sm"
            disabled={!feature}
            title={title}
            onClick={() =>
              void runAction(`${name}.remove`, async () => {
                await feature!.remove(DEMO_KEY)
                setSnapshot({ action: 'remove', value: undefined })
                appendLog(`[detail] ${name}.remove ${DEMO_KEY} → undefined`)
              })
            }
          />
        </div>
      </div>
      <StorageValue feature={feature} snapshot={snapshot} />
    </div>
  )
}

function StorageValue(props: { feature: StorageFeature | undefined; snapshot: StorageSnapshot | null }) {
  if (!props.feature) {
    return <p className="text-xs text-mist-400 dark:text-mist-500">Not available on this host</p>
  }

  if (!props.snapshot) {
    return (
      <p className="text-xs text-mist-500 dark:text-mist-400">
        Last action: <span className="text-mist-400 italic dark:text-mist-500">none yet</span>
      </p>
    )
  }

  const { action, value } = props.snapshot
  const verb = action === 'set' ? 'Set wrote' : action === 'get' ? 'Get read' : 'Remove →'
  const shown =
    value === undefined ? (
      <span className="font-mono font-medium text-amber-700 dark:text-amber-300">undefined</span>
    ) : (
      <span className="break-all font-mono font-medium text-emerald-700 dark:text-emerald-300">{value}</span>
    )

  return (
    <p className="min-w-0 text-xs text-mist-500 dark:text-mist-400">
      Last action: <span className="font-medium text-mist-700 dark:text-mist-300">{verb}</span> {shown}
    </p>
  )
}
