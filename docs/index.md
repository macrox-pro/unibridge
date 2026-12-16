# unibridge

One typed bridge API for mini-apps on **Telegram**, **VK** (including **OK**) and **MAX**,
extensible to more platforms.

- **Capability-based.** A feature the host lacks is `undefined`, never a silent no-op.
- **Pay only for what you ship.** Adapters load through dynamic `import()`; a single-platform
  Vite build drops the other platforms from the bundle.
- **Escape hatch.** `bridge.native()` / `bridge.nativeOf(id)` return the raw SDK.

**Try it:** open the published
[Playground](https://macrox-pro.github.io/unibridge/playground/) verification console. Same
entry is in the top nav and sidebar. For live mini-app hosts against a local Vite server, use a
tunnel ([Tuna](https://tuna.am)) instead of Pages.

## Quick start

```tsx
import { UnibridgeProvider, useBridgeState, useFeature } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

function App() {
  const { status, platform, launch } = useBridgeState()
  const haptics = useFeature('haptics') // undefined when the host has no haptics

  return (
    <button disabled={!haptics} onClick={() => haptics?.impact('medium')}>
      {status} on {platform} as {launch?.user?.firstName ?? 'anonymous'}
    </button>
  )
}

createRoot(document.getElementById('root')!).render(
  <UnibridgeProvider>
    <App />
  </UnibridgeProvider>,
)
```

Without React:

```ts
import { createBridge } from '@unibridge/core'

const bridge = createBridge()
const launch = await bridge.connect()
bridge.feature('haptics')?.impact('light')
```

## Docs vs playground

| Surface                                      | URL                                                                                                      | Purpose                                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| This documentation site                      | [https://macrox-pro.github.io/unibridge/](https://macrox-pro.github.io/unibridge/)                       | Published docs                             |
| Playground                                   | [https://macrox-pro.github.io/unibridge/playground/](https://macrox-pro.github.io/unibridge/playground/) | Published verification console             |
| Local HTTPS tunnel ([Tuna](https://tuna.am)) | your tunnel URL                                                                                          | Live mini-app hosts against a local `vite` |

Pages is the published demo and docs surface. Mini-app hosts that must hit your machine still
use **Tuna** (or another local HTTPS tunnel) — see
[Manual verification](/platforms/manual-verification#https-tunnel-with-tuna).

## Next

- [Playground](https://macrox-pro.github.io/unibridge/playground/) — published verification console
- [Packages](/packages) — npm packages and playground app
- [Capability matrix](/platforms/mapping) — what each host provides
- [Architecture](/system-architecture) — module map and build variants
- [Release & GitHub Pages](/release) — npm tags and Pages enablement
