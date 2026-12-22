# `@unibridge/vue`

Vue 3 plugin, provider, and composables for [`@unibridge/core`](../core/README.md). Full
API: [docs/api/vue.md](../../docs/api/vue.md).

Same headless control stores as [`@unibridge/react`](../react/README.md): `createControls`
for LIFO back / main / secondary buttons and FIFO dialogs, plus layered `useSafeArea`.

> Status: v0. Published to npm under `@unibridge/vue` from git tags (see
> [docs/release.md](../../docs/release.md)). Peer dependencies: `vue ^3.5` and `@unibridge/core`.

## Setup

```ts
import { createApp } from 'vue'
import { createUnibridge } from '@unibridge/vue'

const app = createApp(App)
app.use(createUnibridge({ autoConnect: true }))
app.mount('#app')
```

`createUnibridge` / `<UnibridgeProvider>` props:

| Prop          | Purpose                                                                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bridge`      | Ready-made bridge; takes precedence over `options`. Read once in `setup`. A later identity change does **not** throw (React throws `invalid_argument`). Keep the prop stable. |
| `options`     | `createBridge` options, read once                                                                                                                                             |
| `autoConnect` | Start connecting on mount (default `true`). Skipped during SSR                                                                                                                |
| `safeArea`    | `{ insets?, cssVars? }`: overrides and optional `--ub-safe-*` CSS variables                                                                                                   |
| `theme`       | `{ cssVars? }`: optional host colors as CSS vars (`true` → `--ub-theme-*`, or `{ prefix, vars, platforms }`)                                                                  |
| `controls`    | `createControls` options (`eagerFallback`, `fallbackOnError`)                                                                                                                 |
| `fallbacks`   | Components rendered when a control is in `fallback` mode (`backButton`, `mainButton`, `secondaryButton`, `dialog`)                                                            |

**Ownership.** `createUnibridge` disposes the controls (and the bridge it created) when the
app unmounts; `UnibridgeProvider` does the same for what it created. A bridge passed via the
`bridge` option or prop is app-owned and is never released.

## Composables

| Composable                   | Returns / does                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `useBridge()`                | The bridge instance (throws outside the plugin or provider)                    |
| `useBridgeState()`           | Live `{ status, platform, launch, error }`                                     |
| `useLaunch()`                | Launch data, `undefined` until ready                                           |
| `useFeature(name)`           | The feature, or `undefined` when unsupported or not ready                      |
| `useColorScheme()`           | Current scheme, kept in sync with the host                                     |
| `useThemeColors()`           | Host palette slots, or `undefined` when the host only reports light/dark       |
| `useSafeArea()`              | Layered insets: override, host, CSS `env()`, none                              |
| `useBackButton(fn, on?)`     | Shows the back button while the scope is active and runs `fn` on press         |
| `useMainButton(config)`      | Owns the main button while `config` is non-null (`MaybeRefOrGetter`)           |
| `useSecondaryButton(config)` | Same for the secondary button                                                  |
| `useDialog()`                | Stable `{ alert, confirm, show }` bound to the dialog control                  |
| `useControl(name)`           | Headless snapshot of `backButton`, `mainButton`, `secondaryButton` or `dialog` |

```vue
<script setup lang="ts">
import { useBackButton, useDialog, useMainButton } from '@unibridge/vue'

useBackButton(() => history.back())
useMainButton({ text: 'Pay', onClick: pay })
const dialog = useDialog()
</script>
```

Button and back-button owners form a stack: the most recently mounted screen wins, and
unmounting it restores the previous one.

## Fallbacks for hosts without native controls

Telegram drives the main/secondary buttons natively. Other hosts and **standalone browser /
PWA** (`platform === 'browser'`) report `mode: 'fallback'`, and you render the UI. Prefer
`controls: { eagerFallback: true }` and `safeArea: { cssVars: true }` for PWA-first apps.
Installable manifest / service worker: [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/)
next to `unibridge()` — see
[Standalone PWA with Vite PWA](../../docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).

Choose where to render fallbacks:

```vue
<!-- 1. In your layout: renders nothing unless the control is in fallback mode and active. -->
<ControlSlot name="mainButton" v-slot="btn">
  <MyMainButton v-if="btn.visible" :disabled="btn.disabled" @click="btn.press">
    {{ btn.text }}
  </MyMainButton>
</ControlSlot>

<!-- 2. On the provider, as named scoped slots or a fallbacks map. -->
<UnibridgeProvider :fallbacks="{ dialog: MyDialog }">
  <template #dialog="dlg">
    <MyDialog v-bind="dlg" />
  </template>
</UnibridgeProvider>
```

A mounted `<ControlSlot>` suppresses the provider's duplicate for the same control.
`createUnibridge` alone has no provider slots: render fallbacks with `<ControlSlot>`.
unibridge ships no visual components.

Fallback dialogs queue in FIFO order. Without a mounted renderer they reject with
`unsupported_feature`; before the bridge is ready they reject with `not_connected`.

See also [docs/architecture/fallback-providers.md](../../docs/architecture/fallback-providers.md).
