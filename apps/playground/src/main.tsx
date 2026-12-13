import { UnibridgeProvider } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <UnibridgeProvider>
    <App />
  </UnibridgeProvider>,
)
