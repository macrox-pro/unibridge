# @unibridge/react

React bindings for [`@unibridge/core`](../core/README.md): a provider, hooks, and a slot
component for host controls. A thin layer over the core stores (`useSyncExternalStore`, with
deterministic server snapshots). API: [docs/api/react.md](../../docs/api/react.md).

> Status: v0. Published to npm under `@unibridge/react` from git tags (see
> [docs/release.md](../../docs/release.md)). Peer dependencies: `react ^19` and `@unibridge/core`.

## Setup

```tsx
import { UnibridgeProvider } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <UnibridgeProvider>
    <App />
  </UnibridgeProvider>,
)
```

`UnibridgeProvider` props:

| Prop          | Purpose                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `bridge`      | Ready-made bridge; takes precedence over `options`. Read once: changing the identity throws `invalid_argument`     |
| `options`     | `createBridge` options, read once on mount                                                                         |
| `autoConnect` | Start connecting on mount (default `true`)                                                                         |
| `safeArea`    | `{ insets?, cssVars? }`: overrides and optional `--ub-safe-*` CSS variables                                        |
| `theme`       | `{ cssVars? }`: optional host colors as CSS vars (`true` → `--ub-theme-*`, or `{ prefix, vars, platforms }`)       |
| `controls`    | `createControls` options (`eagerFallback`, `fallbackOnError`)                                                      |
| `fallbacks`   | Components rendered when a control is in `fallback` mode (`backButton`, `mainButton`, `secondaryButton`, `dialog`) |

**Ownership.** When the provider creates the bridge itself (no `bridge` prop), it disposes that
bridge on unmount. A bridge passed as a prop is app-owned: unmounting the provider leaves it
connected.

## Hooks

| Hook                         | Returns / does                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `useBridge()`                | The bridge instance (throws outside the provider)                              |
| `useBridgeState()`           | Live `{ status, platform, launch, error }`                                     |
| `useLaunch()`                | Launch data, `undefined` until ready                                           |
| `useFeature(name)`           | The feature, or `undefined` when unsupported or not ready                      |
| `useColorScheme()`           | Current scheme, kept in sync with the host                                     |
| `useThemeColors()`           | Host palette slots, or `undefined` when the host only reports light/dark       |
| `useSafeArea()`              | Layered insets: override, host, CSS `env()`, none                              |
| `useBackButton(fn, on?)`     | Shows the back button while mounted and runs `fn` on press                     |
| `useMainButton(config)`      | Owns the main button while `config` is non-null                                |
| `useSecondaryButton(config)` | Same for the secondary button                                                  |
| `useDialog()`                | Stable `{ alert, confirm, show }` bound to the dialog control                  |
| `useControl(name)`           | Headless snapshot of `backButton`, `mainButton`, `secondaryButton` or `dialog` |

```tsx
function Checkout() {
  useBackButton(() => history.back())
  useMainButton({ text: 'Pay', onClick: pay }) // inline objects do not flicker
  const dialog = useDialog()

  return <button onClick={() => dialog.confirm('Cancel order?')}>Cancel</button>
}
```

Button and back-button owners form a stack: the most recently mounted screen wins, and
unmounting it restores the previous one.

## Fallbacks for hosts without native controls

Telegram drives the main/secondary buttons natively. Other hosts and **standalone browser / PWA**
(`platform === 'browser'`) report `mode: 'fallback'`, and you render the UI. For PWA-first apps
prefer `controls={{ eagerFallback: true }}` and `safeArea={{ cssVars: true }}`. Installable
manifest / service worker: [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) in the app Vite
config — [Standalone PWA with Vite PWA](../../docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).

Choose where to render fallbacks:

```tsx
// 1. In your layout: renders null unless the control is in fallback mode and active.
<ControlSlot name="mainButton" render={(state) => <MyMainButton {...state} />} />

// 2. Once at the provider (good for dialogs and overlays).
<UnibridgeProvider fallbacks={{ dialog: MyDialog }}>
```

A mounted `<ControlSlot>` suppresses the provider's duplicate for the same control; it registers
during the commit phase, so a later-mounted slot never paints the duplicate frame. For exit
animations or custom visibility, read `useControl(name)` and render yourself. unibridge ships no
visual components.

Fallback dialogs queue in FIFO order. Without a mounted renderer they reject with
`unsupported_feature`; before the bridge is ready they reject with `not_connected`.

## SSR and StrictMode

Server snapshots are deterministic (`pending` controls, no `window` reads); measured CSS
safe-area values apply only after hydration. Control stacks and dialog queues survive
StrictMode double-mount.

See also [docs/architecture/fallback-providers.md](../../docs/architecture/fallback-providers.md).
