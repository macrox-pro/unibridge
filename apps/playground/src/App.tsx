import { useBackButton, useBridge, useBridgeState, useColorScheme, useFeature } from '@unibridge/react'
import type { FeatureName } from '@unibridge/core'
import { useState } from 'react'

const FEATURES: FeatureName[] = [
  'lifecycle',
  'links',
  'haptics',
  'backButton',
  'closingConfirmation',
  'theme',
  'storage',
  'phone',
]

export function App() {
  const bridge = useBridge()
  const state = useBridgeState()
  const scheme = useColorScheme()
  const haptics = useFeature('haptics')
  const storage = useFeature('storage')
  const [stored, setStored] = useState<string | null>(null)
  const [backPresses, setBackPresses] = useState(0)

  useBackButton(() => setBackPresses((count) => count + 1))

  return (
    <main style={{ fontFamily: 'system-ui', padding: 16, maxWidth: 560 }}>
      <h1>unibridge playground</h1>
      <p data-testid="status">
        status: <b>{state.status}</b> | platform: <b>{state.platform ?? 'none'}</b> | scheme: <b>{scheme ?? '-'}</b>
      </p>
      {state.error && (
        <p role="alert">
          error: {state.error.code} - {state.error.message}
        </p>
      )}
      <h2>Features</h2>
      <ul>
        {FEATURES.map((name) => (
          <li key={name}>
            {name}: {state.status === 'ready' ? (bridge.supports(name) ? 'yes' : 'no') : '...'}
          </li>
        ))}
      </ul>
      <h2>Launch</h2>
      <pre data-testid="launch">{JSON.stringify(state.launch ?? null, null, 2)}</pre>
      <h2>Actions</h2>
      <button disabled={!haptics} onClick={() => haptics?.impact('medium')}>
        Haptic impact
      </button>{' '}
      <button
        disabled={!storage}
        onClick={async () => {
          await storage?.set('unibridge-demo', String(Date.now()))
          setStored(await storage!.get('unibridge-demo'))
        }}
      >
        Save and read
      </button>
      <p>
        stored: {stored ?? '-'} | back presses: {backPresses}
      </p>
    </main>
  )
}
