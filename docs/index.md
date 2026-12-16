# unibridge

One typed bridge API for mini-apps on **Telegram**, **VK** (including **OK**) and **MAX**,
extensible to more platforms.

- **Capability-based.** A feature the host lacks is `undefined`, never a silent no-op.
- **Pay only for what you ship.** Adapters load through dynamic `import()`; a single-platform
  Vite build drops the other platforms from the bundle.
- **Escape hatch.** `bridge.native()` / `bridge.nativeOf(id)` return the raw SDK.

## Start here

| Go to                                                            | What you get                   |
| ---------------------------------------------------------------- | ------------------------------ |
| [Quick start](#quick-start) below                                | Minimal React / core snippets  |
| [Playground](https://macrox-pro.github.io/unibridge/playground/) | Published verification console |
| [Guide → Conception](/conception)                                | Product intent and non-goals   |
| [Platforms → Capability matrix](/platforms/mapping)              | What each host provides        |
| [Packages](/packages)                                            | npm packages and Vite plugin   |

For **local** mini-app hosts against a Vite server, use an HTTPS tunnel
([Tuna](https://tuna.am)) — see
[Manual verification](/platforms/manual-verification#https-tunnel-with-tuna). GitHub Pages is the
published docs + playground surface, not a replacement for tunnels.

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

## How the docs are organized

Inspired by common mini-app doc sites (clear **guide** vs **platform** vs **package** sections):

- **Guide** — why the library exists, architecture, host chrome / fallbacks, release.
- **Platforms** — capability matrix, method inventory, per-host notes, signed payload, manual checks.
- **Packages** — what to install from npm and how single-platform Vite builds work.
- **Reference** — architecture decision records (ADRs).
- **Playground** — live console on Pages (separate app under `/playground/`).
