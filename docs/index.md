# UNIBRIDGE

One typed bridge API for mini-apps on **Telegram**, **VK** (including **OK**) and **MAX**,
extensible to more platforms.

- **Capability-based.** A feature the host lacks is `undefined`, never a silent no-op.
- **Pay only for what you ship.** Adapters load through dynamic `import()`; a single-platform
  Vite build drops the other platforms from the bundle.
- **Escape hatch.** `bridge.native()` / `bridge.nativeOf(id)` return the raw SDK.

## Start here

| Go to                                                               | What you get                            |
| ------------------------------------------------------------------- | --------------------------------------- |
| [Quick start](#quick-start) below                                   | Install, Vite plugin, and app snippets  |
| [API reference](./api.md)                                           | Bridge, features, controls, helpers     |
| [Playground](https://macrox-pro.github.io/unibridge/playground/)    | Live console; host switcher; live panel |
| [Telegram check bot](https://t.me/unibridge_playground_bot)         | Opens the playground in Telegram        |
| [Why unibridge](./conception.md)                                    | Product intent and non-goals            |
| [How it works](./how-it-works.md)                                   | Runtime flow, detection, contracts      |
| [Host controls and fallbacks](./architecture/fallback-providers.md) | Native chrome, fallbacks, safe area     |
| [Platforms → Capability matrix](./platforms/mapping.md)             | What each host provides                 |
| [Signed payload](./platforms/signed-payload.md)                     | Backend verification recipes            |
| [Packages](./packages.md)                                           | npm packages and single-platform builds |
| [React API](./api/react.md)                                         | Provider, hooks, and `<ControlSlot>`    |
| [Vue API](./api/vue.md)                                             | Plugin, provider, composables           |

For **local** mini-app hosts against a Vite server, use an HTTPS tunnel
([Tuna](https://tuna.am)) — see
[Manual verification](./platforms/manual-verification.md#https-tunnel-with-tuna). GitHub Pages is the
published docs + playground surface, not a replacement for tunnels.

## Quick start

Open the [playground](https://macrox-pro.github.io/unibridge/playground/) in a browser to try
hosts without a cabinet: the host switcher (or `?mock=telegram|vk|ok|max|browser`) simulates
Telegram, VK, OK, MAX, and a mock browser. It never activates inside a real Telegram, VK, OK,
or MAX WebView. Details: [Manual verification](./platforms/manual-verification.md#browser-host-preview).

The read-only
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
shows live `useViewport()` dimensions in CSS pixels and the source-scoped `useFullscreen()`
boolean plus scope, with distinct Pending, Unknown, and Unsupported readings. Use the
[browser preview](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen) for
live resize and `document-target` fullscreen, or the
[Telegram mock](https://macrox-pro.github.io/unibridge/playground/?mock=telegram#viewport-fullscreen)
and [VK mock](https://macrox-pro.github.io/unibridge/playground/?mock=vk#viewport-fullscreen)
for `host-shell` and `host-placement` fixtures. Feature semantics:
[`viewport`](./api/features.md#viewport) and [`fullscreen`](./api/features.md#fullscreen).

Install core and the React or Vue bindings:

```sh
yarn add @unibridge/core @unibridge/react
# or: yarn add @unibridge/core @unibridge/vue
```

Add the Vite plugin in the app's `vite.config.ts`. Keep the framework plugin you already
use (`react()` or `vue()`). `unibridge()` keeps every mini-app adapter (Telegram, VK
including OK, and MAX). That is the default for a new app:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { unibridge } from '@unibridge/core/vite'

export default defineConfig({
  plugins: [react(), unibridge()],
})
```

To ship one host, pass `platforms` with the ids to keep (`telegram`, `vk`, or `max`):

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { unibridge } from '@unibridge/core/vite'

export default defineConfig({
  plugins: [react(), unibridge({ platforms: ['telegram'] })],
})
```

The same subset also comes from either of these commands:

```sh
UNIBRIDGE_PLATFORMS=telegram vite build
vite build --mode telegram
```

`unibridge()` and `unibridge({ platforms: 'all' })` both keep every adapter. The three
selection methods, in order: [Packages](./packages.md#single-platform-builds).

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

## React

`UnibridgeProvider`, hooks, and `<ControlSlot>` wrap the core stores. Full list:
[React API](./api/react.md).

## Vue

With Vue, install the plugin and use the same feature names. Full list: [Vue API](./api/vue.md).

```ts
import { createApp } from 'vue'
import { createUnibridge, useBridgeState, useFeature } from '@unibridge/vue'
import App from './App.vue'

createApp(App).use(createUnibridge()).mount('#app')

// inside a component setup:
const state = useBridgeState()
const haptics = useFeature('haptics')
```

Without a framework:

```ts
import { createBridge } from '@unibridge/core'

const bridge = createBridge()
const launch = await bridge.connect()
bridge.feature('haptics')?.impact('light')
```

## How the docs are organized

- **Guide** — why the library exists, how the bridge works, host controls and fallbacks.
- **Platforms** — capability matrix, method inventory, per-host notes, signed payload, manual checks.
- **Packages** — what to install from npm and how to keep one platform or all of them.
- **API** — core, features, React, Vue, and signed-payload pages.
- **Playground** — live console on Pages (separate app under `/playground/`). In a browser, switch hosts with the preview control. Open it in Telegram with the [check bot](https://t.me/unibridge_playground_bot).
