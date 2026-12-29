# Host controls and fallbacks

How to handle UI-adjacent capabilities (`safeArea`, `backButton`, `mainButton`,
`secondaryButton`, `dialog`) when an application runs across Telegram, VK/OK, MAX, and standalone
browsers / PWAs — without shipping an opinionated UI kit and without coupling logic to React.

See also: [Why unibridge](../conception.md), [How it works](../how-it-works.md), [Packages](../packages.md).

## Problem

Mini-app hosts differ in what native controls they render outside the WebView DOM:

| Capability                          | Telegram                                          | MAX                           | VK / OK                                                      | Browser / PWA                                       |
| ----------------------------------- | ------------------------------------------------- | ----------------------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| `backButton`                        | Native header button (>= 6.1)                     | Native header button          | None                                                         | None (browser history / app header)                 |
| `mainButton` / `secondaryButton`    | Native bottom buttons                             | None                          | None                                                         | None                                                |
| `dialog` (`alert`/`confirm`/`show`) | Native popups (>= 6.2)                            | None                          | None                                                         | `window.alert`/`confirm` only (poor PWA UX)         |
| `safeArea` insets                   | `safeAreaInset` + `contentSafeAreaInset` (>= 8.0) | None (`getViewportSize` only) | `VKWebAppUpdateConfig.insets` / `VKWebAppUpdateInsets` (iOS) | CSS `env(safe-area-inset-*)` + `viewport-fit=cover` |

Without a fallback architecture, teams running one codebase across mini-apps and a standalone PWA
face two bad options:

1. Scatter `if (bridge.supports(...))` and duplicate DOM buttons across every screen.
2. Bundle a heavy UI kit inside the bridge library, clashing with every consumer's design system
   (Tailwind, VKUI, Ant Design, Vuetify, PrimeVue, custom CSS).

## Industry patterns and prior art

This design synthesizes proven patterns used across cross-framework and hybrid web/native tooling:

- **Framework-agnostic immutable external stores**
  ([Zag.js](https://zagjs.com/), [TanStack Store](https://tanstack.com/store/latest),
  [`@tma.js/sdk`](https://docs.telegram-mini-apps.com/packages/tma-js-sdk),
  [isorouter](https://github.com/pidkhvatylin-my/isorouter)):
  Put state machines, ownership rules, and host synchronization in a pure TypeScript store that
  exposes `subscribe(listener)` and `getSnapshot()` returning an immutable object with a new
  reference per update. Every framework binds the same contract with its native primitive:
  - React 19: `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`.
  - Vue 3: `shallowRef(getSnapshot())` updated inside `subscribe`, torn down with `onScopeDispose`
    (shallow avoids unnecessary deep proxy wrapping of immutable snapshots, matching
    [`@tma.js/sdk-vue`](https://docs.telegram-mini-apps.com/packages/tma-js-sdk-vue)).
  - Svelte 5 / Solid / vanilla: direct `subscribe` + `getSnapshot`.
- **Inversion of Control (IoC) via Provider Registry + Scoped Slots**
  ([Radix Primitives](https://www.radix-ui.com/primitives), [Reka UI](https://reka-ui.com/),
  [XMachines views](https://xmachin.es/en/docs/7.4/guides/views), React composition patterns):
  The library owns behavior, state, lifecycle, and accessibility
  semantics; the application supplies the visual component once at the shell or provider level.
  React uses component props / render props; Vue uses named scoped slots or a component map via
  `provide`/`inject`.
- **Layout-owned fallback containers**
  ([Capacitor](https://capacitorjs.com/docs), [VKUI](https://vkui.io/) `AppRoot`):
  Forcing a `position: fixed` fallback overlay from a root provider breaks scroll containers,
  drawers, and `z-index` stacks. Letting the app place a `<ControlSlot>` inside its own layout shell
  (or read fallback state via `useControl()`) gives the app full control over placement, while a
  provider-level `fallbacks` map still works for simple overlays (such as dialogs or quick PWA
  setup).
- **Layered Safe-Area Resolution**
  ([MDN `env()`](https://developer.mozilla.org/en-US/docs/Web/CSS/env),
  [Telegram Mini Apps](https://core.telegram.org/bots/webapps) Bot API 8.0+,
  [VK Bridge](https://dev.vk.ru/ru/mini-apps/bridge) /
  [`@vkontakte/vk-bridge` 3.1](https://www.npmjs.com/package/@vkontakte/vk-bridge) /
  [VKUI](https://vkui.io/) `AppRoot`,
  [`react-native-safe-area-context`](https://github.com/AppAndFlow/react-native-safe-area-context)):
  - On web/PWA, CSS `env(safe-area-inset-*)` (with `viewport-fit=cover`) is the standard mechanism
    and needs zero JS measurement for pure CSS layout.
  - Telegram exposes two distinct layers: `safeAreaInset` (device notch / home indicator) and
    `contentSafeAreaInset` (Telegram's own header and bars), plus `--tg-safe-area-inset-*` and
    `--tg-content-safe-area-inset-*`.
  - VK Bridge 3.1 exposes `insets?: { top, right, bottom, left }` via `VKWebAppUpdateConfig` and
    `VKWebAppUpdateInsets`; VKUI accepts `<AppRoot safeAreaInsets={useInsets() || undefined}>` and
    falls back to CSS defaults when `undefined`, allowing partial overrides.
  - Exposing one normalized CSS custom property set (`--ub-safe-*`) avoids double padding (summing
    host pixels and CSS `env()` twice) and avoids unnecessary JS re-renders.

## Capability taxonomy

Not every platform-specific API should get a fallback. Every capability belongs to exactly one of
four categories:

| Category                                    | Examples                                                                                                                               | Core contract                                                                                                               | Fallback strategy                                                                                                                                                                                                                                            |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. Universal Bridge Capabilities**        | `lifecycle`, `links`, `haptics`, `closingConfirmation`, `storage`, `cloudStorage`, `secureStorage`, `phone`, `qr`, `share`, `location` | `FeatureMap` (concepts shared by 2+ hosts). Missing = `undefined`.                                                          | None. Callers handle absence explicitly; never fake haptics or secure storage.                                                                                                                                                                               |
| **2. Host Controls with IoC Fallback**      | `backButton`, `mainButton`, `secondaryButton`, `dialog`                                                                                | Native host driver attached by adapter when host provides it + framework-free headless controller store (`createControls`). | Developer supplies visual fallback component/slot once in React/Vue provider or layout slot.                                                                                                                                                                 |
| **3. Layered Environment / Layout Signals** | `safeArea`, `theme`, `viewport`                                                                                                        | Universal read/subscribe contract when 2+ hosts report it.                                                                  | Layered resolution: `safeArea` / `theme` use override → host → CSS `env()` / `prefers-color-scheme`; `viewport` resolves each axis override → host → browser (`visualViewport` only when both dimensions are valid, otherwise `innerWidth` / `innerHeight`). |
| **4. Platform-Only Escape Hatch**           | `openInvoice`, `VKWebAppShowOrderBox`, `shareToStory`, `NfcManager`, `OKWebAppCallAPIMethod`                                           | `bridge.nativeOf(id)` only.                                                                                                 | None. No cross-platform abstraction until semantics align across hosts.                                                                                                                                                                                      |

## Three-layer architecture

```mermaid
flowchart TB
  core["@unibridge/core (framework-free, zero DOM UI)<br/>Bridge + FeatureMap · host control drivers<br/>headless control stores · safe-area + viewport resolvers"]
  react["@unibridge/react<br/>Provider + fallbacks<br/>control hooks · ControlSlot"]
  vue["@unibridge/vue<br/>createUnibridge / Provider<br/>control composables · ControlSlot"]
  app["Consumer App (Telegram / VK / MAX / PWA)<br/>design system components<br/>rendered into ControlSlots via IoC"]
  core --> react
  core --> vue
  react -.-> app
  vue -.-> app
```

### Single-Platform Bundle Isolation Guarantee

Single-platform builds (see [How it works](../how-it-works.md#single-platform-builds) and
[Packages](../packages.md#single-platform-builds)):

- Adapters are loaded only via dynamic `import()` inside `platforms/<id>.ts`.
- Native control drivers (for example Telegram `MainButton` / `SecondaryButton`) MUST be created
  inside `telegram.adapter.ts` and returned on `AdapterSession` (or an internal adapter driver
  slot), never imported statically by the headless controller.
- When building for VK (`build:vk`) or MAX (`build:max`), Telegram's adapter chunk is tree-shaken
  away completely. The headless `mainButton` controller receives `driver === undefined` and
  automatically activates `mode: 'fallback'`.

## Host controls controller contract

Entry point: `createControls(bridge, options?)` from `@unibridge/core` (tree-shakable). Options:
`{ eagerFallback?: boolean; fallbackOnError?: boolean }`.

`<ControlSlot>` visibility rule: render `null` whenever `mode !== 'fallback'`, or
`visible === false` (buttons / backButton), or `current === null` (dialog). Apps that need exit
animations read `useControl(name)` directly instead of relying on the slot.

### Resolution mode (`pending` | `native` | `fallback`)

A real-world pitfall on mobile mini-apps (especially Telegram iOS) is the **startup fallback
flash**: while `bridge.connect()` is still loading the host SDK or checking versions, rendering a
DOM fallback button causes a visible flicker before the native button takes over.

Every control controller therefore exposes an explicit mode:

```ts
export type ControlMode = 'pending' | 'native' | 'fallback'
```

- `'pending'`: `bridge.getState().status` is `'idle'` or `'connecting'`, or during SSR. Fallback
  renderers MUST render nothing in `'pending'` mode.
- `'native'`: bridge is `'ready'` AND the connected adapter supplied a native driver for this
  control. Controller synchronizes active state to the host SDK; fallback renderer renders nothing.
- `'fallback'`: bridge is `'ready'` (or `'error'` when fallback is explicitly allowed) AND the
  connected host has no native driver for this control. Fallback renderer renders the developer's
  component with the active snapshot.

Optional escape hatch for PWA-first apps that want instant fallback when no mini-app signals exist:
because `bridge.platform` is detected synchronously on `createBridge()`, a controller can support
`eagerFallback: true` to switch `platform === 'browser'` straight to `'fallback'`. Default remains
conservative (`'pending'` until `'ready'`) so SSR hydration stays deterministic.

### LIFO ownership stack (preventing screen/modal clobbering)

In SPA routing transitions and modal overlays, Screen B often mounts and claims `mainButton` or
`backButton` **before** Screen A unmounts. A naive `useEffect` / `onUnmounted` cleanup calling
`hide()` wipes out Screen B's active button.

Every controller maintains an ordered stack of active registrations:

```ts
export interface ControlHandle<T> {
  update(next: T): void
  release(): void
}
```

Rules:

1. Mounting a hook/composable calls `controller.acquire(initial)` and receives a handle.
2. Re-rendering updates that entry via `handle.update(next)` without tearing down native listeners
   or changing stack order.
3. Only the **top enabled entry** on the stack drives the native host control (or appears in the
   fallback snapshot).
4. Unmounting calls `handle.release()`, removing only that entry. If an entry below it is still
   active, the controller immediately restores the previous screen's button state.
5. Click callbacks are dispatched through the top entry's latest function reference, so inline
   arrow functions never cause native button flicker.

### Candidate host control surfaces

Names stay short, precise, and consistent across core, React, and Vue:

#### `mainButton` & `secondaryButton` (Bottom Actions)

Normalized state shared by the native Telegram driver and fallback renderers:

```ts
export interface ButtonConfig {
  text: string
  visible?: boolean // default true while acquired
  disabled?: boolean // default false
  loading?: boolean // default false
  /** Semantic hints; native drivers map what the host supports, fallback components use freely. */
  color?: string
  textColor?: string
  /** Secondary button position hint (Telegram SecondaryButton supports left/right/top/bottom). */
  position?: 'left' | 'right' | 'top' | 'bottom'
  onClick: () => void
}

export interface ButtonState {
  mode: ControlMode
  visible: boolean
  text: string
  disabled: boolean
  loading: boolean
  color?: string
  textColor?: string
  position?: 'left' | 'right' | 'top' | 'bottom'
  /** Invoked by the fallback UI component when the user clicks/taps it. */
  press: () => void
}
```

- **Telegram driver:** maps to `WebApp.MainButton` / `WebApp.SecondaryButton` (`setParams`,
  `showProgress`/`hideProgress`, `show`/`hide`, `onClick`/`offClick`). Respects Telegram's version
  gate (`SecondaryButton` requires Bot API >= 7.10; below that, `secondaryButton` falls back).
- **VK / OK / MAX / Browser:** no native driver → `mode: 'fallback'` → renders developer's button.

#### `backButton`

Extends the existing `BackButtonFeature` (native on Telegram >= 6.1 and MAX):

```ts
export interface BackState {
  mode: ControlMode
  visible: boolean
  /** Invoked by the fallback header/navigation button. */
  press: () => void
}
```

- **Telegram (>= 6.1) & MAX:** `mode: 'native'`, drives native `BackButton` with LIFO stack.
- **VK / OK / Browser / PWA:** `mode: 'fallback'`, lets the app render its own header back button
  or bind to router history without duplicating `if (!bridge.supports('backButton'))` checks.

#### `dialog` (Queue-based Async Fallback)

Unlike declarative buttons, `dialog` (`alert`, `confirm`, `show`) is imperative and Promise-based:

```ts
export type PendingDialog =
  | { kind: 'alert'; message: string; resolve: () => void }
  | { kind: 'confirm'; message: string; resolve: (ok: boolean) => void }
  | { kind: 'show'; request: DialogRequest; resolve: (id: string | null) => void }

export interface DialogState {
  mode: ControlMode
  /** Head of the FIFO queue when a fallback modal should be shown; null otherwise. */
  current: PendingDialog | null
}
```

- **Telegram (>= 6.2):** calls native `showAlert` / `showConfirm` / `showPopup` (`current` stays
  `null`).
- **VK / OK / MAX / Browser / PWA:**
  - If the app registered a fallback dialog renderer, calling `dialog.confirm(...)` pushes onto a
    FIFO queue and renders the app's modal component; resolving the modal resolves the Promise.
  - If **no** fallback dialog renderer is registered, the controller does **not** silently call
    `window.alert`/`window.confirm` (no surprise blocking browser popups); it rejects with
    `UnibridgeError('unsupported_feature')` unless the developer explicitly installs a custom
    fallback.

## Safe-area layered fallback contract

Safe-area insets are layout signals, not UI widgets.

### Host ground truth

| Host              | Source                                                                                                     | Notes                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Telegram (>= 8.0) | `WebApp.safeAreaInset` + `WebApp.contentSafeAreaInset`; events `safeAreaChanged`, `contentSafeAreaChanged` | Two distinct layers: device notch/bar (`device`) and Telegram header/controls (`content`).                                                        |
| VK (native iOS)   | `VKWebAppUpdateConfig.insets` + `VKWebAppUpdateInsets` event (`@vkontakte/vk-bridge` 3.1 `Insets`)         | Single inset rect (`{ top, right, bottom, left }`). Guard against virtual keyboard bleeding into `bottom` (for example values > 150 px on focus). |
| MAX               | Not documented (`getViewportSize` only)                                                                    | Falls back to CSS `env()` / developer override.                                                                                                   |
| Browser / PWA     | CSS `env(safe-area-inset-top\|right\|bottom\|left)` (requires `viewport-fit=cover`)                        | Desktop PWAs with Window Controls Overlay also have `env(titlebar-area-*)` in CSS.                                                                |

Because **two hosts** (Telegram and VK) natively report safe-area insets, `safeArea` qualifies as a
universal capability (present on at least two hosts) while also
supporting clean layered fallbacks for MAX and standalone PWAs.

### Data shape and precedence

```ts
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface SafeArea {
  /** Where the active values came from. */
  source: 'override' | 'host' | 'css-env' | 'none'
  /** Hardware/OS safe area (notch, status bar, home indicator). */
  device: Insets
  /** Host UI safe area (Telegram header/bar; zeros where host has none). */
  content: Insets
  /** Combined inset (device + content per side) — what app content should pad against. */
  total: Insets
}
```

Resolution order per edge (partial overrides supported, matching VKUI `AppRoot.safeAreaInsets`):

1. **Developer override** passed to provider (`safeArea={{ insets: { top: 48 } }}`), useful for PWA
   custom headers, desktop framing, Storybook, or tests.
2. **Live host insets** when the connected host reports them (Telegram `device` + `content`; VK
   `device`).
3. **CSS `env(safe-area-inset-*)`** fallback on MAX, VK web, and standalone Browser/PWA.

### Preventing double padding: CSS custom properties first

A common bug is applying CSS `env(safe-area-inset-top)` **and** adding JS `safeAreaInset.top`,
resulting in double top padding on iOS.

Best practice:

- Provide a small framework-agnostic helper (`syncSafeAreaCss(bridge, target?)`, optionally enabled
  by the provider via `safeArea={{ cssVars: true }}`):
  - Writes `--ub-safe-top`, `--ub-safe-right`, `--ub-safe-bottom`, `--ub-safe-left` (plus
    `--ub-safe-device-*` and `--ub-safe-content-*` when needed).
  - When `source === 'host'` or `'override'`, sets exact pixel values (`${px}px`), overriding the
    CSS fallback so `env()` is never added on top.
  - When `source === 'css-env'`, sets `env(safe-area-inset-<side>, 0px)`, giving zero-JS-layout-
    thrash accuracy in PWAs.
- Provide a reactive hook/composable (`useSafeArea()`) for JS consumers (canvas, virtualized
  lists, floating element positioning). Avoid reading JS insets in every layout component when CSS
  variables suffice.

### Optional host theme colors

`theme.colorScheme()` is universal (`light` / `dark`). Host palettes are not: only Telegram
publishes hex colors via `themeParams`. `theme.colors()` returns a partial slot map when the host
sends colors, otherwise `undefined` (VK, OK, MAX, browser). No invented hex.

Slots (kebab-case after the CSS prefix): `background`, `secondaryBackground`, `text`, `hint`,
`link`, `button`, `buttonText`, `headerBackground`, `accentText`, `sectionBackground`,
`sectionHeaderText`, `subtitle`, `destructive`, `separator`, `bottomBar`.

Opt-in CSS binding mirrors safe-area:

```tsx
<UnibridgeProvider
  theme={{
    cssVars: true, // → --ub-theme-background, …
    // or:
    // cssVars: {
    //   prefix: '--app-',
    //   vars: { background: '--surface' },
    //   platforms: { telegram: { prefix: '--tg-' } },
    // },
  }}
/>
```

`syncThemeCss` / `resolveThemeCssNames` live in `@unibridge/core`. Name resolution (first match):
platform `vars` → platform `prefix` → top-level `vars` → top-level `prefix` → `--ub-theme-` +
kebab slot. Unsubscribe clears only properties this call wrote. Apps bind with
`var(--ub-theme-background, #fff)` so hosts without colors keep the fallback. Hooks:
`useThemeColors()` (React / Vue).

## Framework integration blueprints

Both React and Vue consume the exact same `@unibridge/core` stores. Neither framework re-implements
ownership stacks, host sync, or precedence rules.

### React (`@unibridge/react`)

**1. Provider with optional fallback registry & safe-area config:**

```tsx
import { ControlSlot, UnibridgeProvider } from '@unibridge/react'

export function App() {
  return (
    <UnibridgeProvider
      safeArea={{ cssVars: true }}
      fallbacks={{
        dialog: MyDialog, // overlay fallback rendered by provider
      }}
    >
      <div className="app-shell">
        <header>
          <ControlSlot name="backButton" render={(back) => <MyBackButton {...back} />} />
        </header>

        <main>{/* routes */}</main>

        <footer>
          <ControlSlot name="secondaryButton" render={(btn) => <MySecondaryButton {...btn} />} />
          <ControlSlot name="mainButton" render={(btn) => <MyPrimaryButton {...btn} />} />
        </footer>
      </div>
    </UnibridgeProvider>
  )
}
```

**2. Screen code (identical across Telegram, VK, MAX, and PWA):**

```tsx
import { useBackButton, useMainButton } from '@unibridge/react'

export function CheckoutPage({ total, onPay, onBack }: Props) {
  useBackButton(onBack)
  useMainButton({
    text: `Pay ${total}`,
    onClick: onPay,
  })

  return <section>Order summary...</section>
}
```

**3. Headless hook alternative (no `<ControlSlot>` required):**

```tsx
const main = useControl('mainButton')
// Render only when main.mode === 'fallback' && main.visible
```

**React binding invariants:**

- Every store subscription uses `useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)`.
- `useMainButton` keeps one stack registration per mount and updates config/callback without
  re-acquiring the slot on every render.
- If a `<ControlSlot name="mainButton">` is mounted, the provider does NOT also render a duplicate
  fallback for `mainButton` (single active outlet rule, tracked via a ref-count on the controller
  or context).

### Vue 3 (`@unibridge/vue`)

**1. Plugin or Provider with idiomatic named scoped slots (or component registry):**

```vue
<!-- App.vue -->
<script setup lang="ts">
import { ControlSlot, UnibridgeProvider } from '@unibridge/vue'
import MyPrimaryButton from './components/MyPrimaryButton.vue'
import MyBackButton from './components/MyBackButton.vue'
import MyDialog from './components/MyDialog.vue'
</script>

<template>
  <UnibridgeProvider :safe-area="{ cssVars: true }">
    <template #dialog="dlg">
      <MyDialog v-if="dlg.current" :dialog="dlg.current" />
    </template>

    <div class="app-shell">
      <header>
        <ControlSlot name="backButton" v-slot="back">
          <MyBackButton v-if="back.visible" @click="back.press" />
        </ControlSlot>
      </header>

      <main>
        <RouterView />
      </main>

      <footer>
        <ControlSlot name="mainButton" v-slot="btn">
          <MyPrimaryButton v-if="btn.visible" :disabled="btn.disabled" :loading="btn.loading" @click="btn.press">
            {{ btn.text }}
          </MyPrimaryButton>
        </ControlSlot>
      </footer>
    </div>
  </UnibridgeProvider>
</template>
```

**2. Screen code (`<script setup>`):**

```vue
<script setup lang="ts">
import { useBackButton, useMainButton } from '@unibridge/vue'

const props = defineProps<{ total: string }>()
const emit = defineEmits<{ pay: []; back: [] }>()

useBackButton(() => emit('back'))
useMainButton(() => ({
  text: `Pay ${props.total}`,
  onClick: () => emit('pay'),
}))
</script>
```

**Vue 3 binding invariants:**

- Bind core snapshots with `shallowRef(store.getSnapshot())` + `store.subscribe(...)`, and clean up
  with `onScopeDispose` (works in components, composables, and Pinia stores).
- Accept Vue-idiomatic `MaybeRefOrGetter<ButtonConfig>` in `useMainButton` (tracked via
  `watchEffect` to call `handle.update(...)`).
- Provide the bridge and controllers via typed `InjectionKey` (`provide`/`inject`), supporting both
  `app.use(createUnibridge(...))` and `<UnibridgeProvider>` (for nested/test trees).
- Support both scoped slots (`#mainButton="btn"`) and a `fallbacks` component map prop so apps
  using JSX/TSX in Vue or global plugin registration have parity with React.

### Future frameworks (Svelte, Solid, vanilla)

Any framework binds directly to the same `@unibridge/core` controller stores:

- `store.getSnapshot()` → immutable state snapshot
- `store.subscribe(fn)` → returns unsubscribe function
- `controller.acquire(config)` → returns `{ update, release }`

No core changes are required to add another framework package.

## Edge cases and testing checklist

Any implementation slice following this architecture must test:

1. **No startup fallback flash:** while `status === 'connecting'`, `mode === 'pending'` and
   fallback slot renders nothing.
2. **No duplicate rendering:** when native host driver exists (for example Telegram `MainButton`),
   `mode === 'native'` and fallback slot renders nothing.
3. **LIFO stack restoration:** mounting Screen B over Screen A transfers control to B; unmounting
   A first leaves B untouched; unmounting B restores A.
4. **Stable handler updates:** changing `onClick` closure or `text`/`loading` does not hide/show
   the native control or drop stack priority.
5. **Safe-area precedence:** override beats host; host beats `css-env`; partial overrides preserve
   non-overridden sides; VK keyboard-height `bottom` clamp does not inflate padding.
6. **Dialog fallback queue & missing fallback error:** two concurrent `confirm()` calls resolve in
   FIFO order; calling fallback dialog with no renderer rejects with `unsupported_feature` rather
   than silently invoking `window.confirm`.
7. **SSR safety:** rendering provider and hooks with no `window` produces deterministic output and
   no hydration errors.
8. **Single-platform bundle check:** `yarn check:bundles` still passes — Telegram button driver
   code must not appear in `vk` or `max` bundles.

## Standalone PWA with Vite PWA

unibridge **supports PWA as a runtime target**, not as a packaging plugin:

| Concern                          | Who owns it                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Detect “plain browser / PWA”     | `@unibridge/core` → platform `browser`                                                                |
| Host controls when no native SDK | `createControls` → `mode: 'fallback'` + React/Vue `<ControlSlot>` / `fallbacks`                       |
| Notch / home-indicator padding   | Layered `safeArea` → CSS `env(safe-area-inset-*)` when no host insets (`viewport-fit=cover` required) |
| Installability, SW, offline      | **Your app** — typically [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/)                       |

Do **not** add `vite-plugin-pwa` to `@unibridge/core` / `react` / `vue`. Keep the service worker
and Web App Manifest in the application Vite config next to `unibridge()`.

### Minimal consumer setup

Docs: [Vite PWA Getting Started](https://vite-pwa-org.netlify.app/guide/).

```ts
// vite.config.ts (application)
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react' // or vue()
import { VitePWA } from 'vite-plugin-pwa'
import { unibridge } from '@unibridge/core/vite'

export default defineConfig({
  plugins: [
    react(),
    unibridge(), // optional; use for single-platform drops
    VitePWA({
      registerType: 'autoUpdate',
      // Optional while developing install / SW behaviour:
      // devOptions: { enabled: true },
      manifest: {
        name: 'My Mini App',
        short_name: 'MyApp',
        display: 'standalone',
        theme_color: '#000000',
        background_color: '#ffffff',
        // icons: [ ... ] — generate with PWA Assets Generator if needed
      },
    }),
  ],
})
```

HTML / layout requirements that unibridge expects for the CSS safe-area layer:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

```tsx
<UnibridgeProvider
  autoConnect
  safeArea={{ cssVars: true }}
  controls={{ eagerFallback: true }} // skip pending flicker on pure browser/PWA
  fallbacks={{/* backButton, mainButton, secondaryButton, dialog */}}
>
  {children}
</UnibridgeProvider>
```

Notes:

- Installed PWAs still report `bridge.platform === 'browser'` (no mini-app launch signature).
- Prefer `eagerFallback: true` for PWA-first shells so controls do not sit in `'pending'`.
- Use `safeArea={{ cssVars: true }}` (or call `syncSafeAreaCss`) so padding uses
  `--ub-safe-*` instead of stacking `env()` on top of host pixels when you later open the same
  build inside Telegram/VK.
- Tunneling a PWA build for phone install checks: expose the Vite (or preview) port with
  [Tuna](https://tuna.am) the same way as the playground — see
  [manual-verification.md](../platforms/manual-verification.md#https-tunnel-with-tuna). HTTPS is
  required for service workers outside `localhost`.

## Implementation slices

These slices shipped. They stay here as the implementation record:

1. **Slice 1 — Safe-area (`safeArea` feature + CSS vars + layered fallback):** **Done.**
   - Core: `SafeAreaFeature` on Telegram (`safeAreaInset` + `contentSafeAreaInset`) and VK
     (`insets` + `VKWebAppUpdateInsets` with keyboard guard), plus `syncSafeAreaCss` helper.
   - React: `useSafeArea()` + `safeArea` option on `<UnibridgeProvider>` (overrides + CSS vars).
2. **Slice 2 — Host controls headless controllers + React fallback providers:** **Done.**
   - Core: `createControls` (`backButton`, `mainButton`, `secondaryButton`, `dialog`) with LIFO /
     FIFO + Telegram `MainButton`/`SecondaryButton` on `AdapterSession.drivers`.
   - React: `useMainButton`, `useSecondaryButton`, upgraded `useBackButton`, `useControl`,
     `useDialog`, `<ControlSlot>`, and `<UnibridgeProvider fallbacks={...} controls={...}>`.
3. **Slice 3 — `@unibridge/vue` parity:** **Done.**
   - Vue 3 `createUnibridge` plugin & `<UnibridgeProvider>` (`provide`/`inject`), `shallowRef` +
     `onScopeDispose` composables, named scoped slots + `<ControlSlot>`, on the same core stores.
     Vue does not throw when the provider `bridge` prop identity changes; React does.
