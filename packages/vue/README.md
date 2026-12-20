# `@unibridge/vue`

Vue 3 plugin, provider, and composables for [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core).

Same headless control stores as [`@unibridge/react`](https://www.npmjs.com/package/@unibridge/react):
`createControls` for LIFO back / main / secondary buttons and FIFO dialogs, plus layered
`useSafeArea`.

```ts
import { createApp } from 'vue'
import { createUnibridge, ControlSlot, useMainButton } from '@unibridge/vue'

const app = createApp(App)
app.use(createUnibridge({ autoConnect: true }))
app.mount('#app')
```

Peer dependencies: `vue` ^3.5 and `@unibridge/core`.

**Ownership.** `createUnibridge` disposes the controls (and the bridge it created) when the app
unmounts; `UnibridgeProvider` does the same for what it created. A bridge passed via `bridge` /
`bridge` option is app-owned and is never released. Auto-connect skips during SSR (`window`
absent); connect happens on the client.

`createUnibridge` / `UnibridgeProvider` accept `theme: { cssVars }` the same way as React: `true`
writes `--ub-theme-*` from `theme.colors()` when the host publishes a palette (Telegram
`themeParams`); `{ prefix, vars, platforms }` remaps property names. `useThemeColors()` returns
that snapshot or `undefined`.

Standalone **browser / PWA** uses the same fallback controls and CSS safe-area layer as React.
Installability (manifest / SW) belongs in the app via
[`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) next to `unibridge()` — see
[fallback-providers §9](../../docs/architecture/fallback-providers.md#9-standalone-pwa-with-vite-pwa).
