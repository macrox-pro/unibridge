import type { Bridge } from '@unibridge/core'
import { UnibridgeProvider } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

import { App, FallbackDialog } from './App'

async function resolveBridge(): Promise<Bridge | undefined> {
  if (!import.meta.env.DEV) return undefined
  const params = new URLSearchParams(window.location.search)
  const mock = params.get('mock')
  if (!mock) return undefined
  if (mock !== 'telegram' && mock !== 'vk' && mock !== 'ok' && mock !== 'max' && mock !== 'browser') {
    return undefined
  }
  const { createMockBridge } = await import('@unibridge/core/mock')
  if (mock === 'ok') return createMockBridge({ platform: 'vk', host: 'ok' })
  if (mock === 'vk') return createMockBridge({ platform: 'vk', host: 'vk' })
  return createMockBridge({ platform: mock })
}

async function boot(): Promise<void> {
  const bridge = await resolveBridge()
  createRoot(document.getElementById('root')!).render(
    <UnibridgeProvider bridge={bridge} fallbacks={{ dialog: FallbackDialog }} controls={{ eagerFallback: true }}>
      <App />
    </UnibridgeProvider>,
  )
}

void boot()
