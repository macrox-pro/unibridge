import { UnibridgeProvider } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

import { App, FallbackDialog } from './App'

createRoot(document.getElementById('root')!).render(
  <UnibridgeProvider fallbacks={{ dialog: FallbackDialog }} controls={{ eagerFallback: true }}>
    <App />
  </UnibridgeProvider>,
)
