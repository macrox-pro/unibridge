import type { FeatureMap } from '@unibridge/core'
import { useDialog, useFeature } from '@unibridge/react'
import type { ReactNode } from 'react'

import { ActionButton } from './ui/action-button'
import { Panel } from './ui/panel'

const DEMO_KEY = 'unibridge-demo'
const EXAMPLE_URL = 'https://example.com'

export function ActionsPanel(props: {
  runAction: (label: string, fn: () => void | Promise<void>) => Promise<void>
  appendLog: (line: string) => void
}) {
  const { runAction, appendLog } = props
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
  const dialog = useDialog()

  return (
    <Panel title="Actions">
      <p className="mb-3 text-sm text-mist-600 dark:text-mist-400">
        Disabled buttons mean the feature is unsupported on this host.
      </p>

      <Section title="Lifecycle and links">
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
      </Section>

      <Section title="Haptics, back, closing">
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
      </Section>

      <Section title="Storage">
        <StorageRow name="storage" feature={storage} runAction={runAction} appendLog={appendLog} />
        <StorageRow name="cloudStorage" feature={cloudStorage} runAction={runAction} appendLog={appendLog} />
        <StorageRow name="secureStorage" feature={secureStorage} runAction={runAction} appendLog={appendLog} />
      </Section>

      <Section title="Phone, dialog, QR, share, location">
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
          onClick={() => void runAction('dialog.alert', () => dialog.alert('unibridge alert'))}
        />
        <ActionButton
          label="Dialog confirm"
          onClick={() =>
            void runAction('dialog.confirm', async () => {
              const accepted = await dialog.confirm('unibridge confirm?')
              appendLog(`[detail] dialog.confirm → ${accepted}`)
            })
          }
        />
        <ActionButton
          label="Dialog show (destructive)"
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
      </Section>
    </Panel>
  )
}

function Section(props: { title: string; children: ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-mist-500 uppercase dark:text-mist-400">
        {props.title}
      </h3>
      <div className="flex flex-wrap gap-2">{props.children}</div>
    </div>
  )
}

function StorageRow(props: {
  name: 'storage' | 'cloudStorage' | 'secureStorage'
  feature: FeatureMap['storage'] | undefined
  runAction: (label: string, fn: () => void | Promise<void>) => Promise<void>
  appendLog: (line: string) => void
}) {
  const { name, feature, runAction, appendLog } = props
  return (
    <div className="mb-2 w-full">
      <p className="mb-1 text-sm font-medium text-mist-800 dark:text-mist-200">{name}</p>
      <div className="flex flex-wrap gap-2">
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
      </div>
    </div>
  )
}
