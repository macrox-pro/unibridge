import type { Bridge } from '@unibridge/core'
import { UnibridgeProvider } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

import { App } from './app'
import { FallbackDialog } from './components/fallbacks/fallback-dialog'

// Side-effect CSS entry for Tailwind / playground theme.
// oxlint-disable-next-line import/no-unassigned-import -- Vite stylesheet entry
import './styles.css'

async function resolveBridge(): Promise<Bridge | undefined> {
  if (!import.meta.env.DEV) return undefined
  const params = new URLSearchParams(window.location.search)
  const mock = params.get('mock')
  if (!mock) return undefined
  if (mock === 'fail') {
    const { createBridge } = await import('@unibridge/core')
    return createBridge({ platforms: [], fallback: false })
  }
  if (mock !== 'telegram' && mock !== 'vk' && mock !== 'ok' && mock !== 'max' && mock !== 'browser') {
    return undefined
  }
  const { createMockBridge } = await import('@unibridge/core/mock')
  if (mock === 'ok') return createMockBridge({ platform: 'vk', host: 'ok' })
  if (mock === 'vk') return createMockBridge({ platform: 'vk', host: 'vk' })
  if (mock === 'telegram') {
    return createMockBridge({
      platform: 'telegram',
      launch: { user: { id: 'mock-user', firstName: 'Mock', username: 'mockuser' } },
      colorScheme: 'dark',
      themeColors: {
        background: '#17212b',
        secondaryBackground: '#232e3c',
        text: '#f5f5f5',
        hint: '#708499',
        link: '#6ab3f3',
        button: '#2481cc',
        buttonText: '#ffffff',
        headerBackground: '#17212b',
        accentText: '#6ab3f3',
        sectionBackground: '#17212b',
        sectionHeaderText: '#6ab3f3',
        subtitle: '#708499',
        destructive: '#ec3942',
        separator: '#0f1620',
        bottomBar: '#17212b',
      },
    })
  }
  return createMockBridge({ platform: mock })
}

async function boot(): Promise<void> {
  const bridge = await resolveBridge()
  createRoot(document.getElementById('root')!).render(
    <UnibridgeProvider
      bridge={bridge}
      fallbacks={{ dialog: FallbackDialog }}
      controls={{ eagerFallback: true }}
      safeArea={{ cssVars: true }}
      theme={{ cssVars: true }}
    >
      <App />
    </UnibridgeProvider>,
  )
}

void boot()
