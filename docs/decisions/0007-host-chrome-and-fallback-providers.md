# ADR 0007: Host chrome headless controllers and fallback providers

Status: accepted

Context: [ADR 0004](0004-capability-based-api.md) keeps `@unibridge/core`'s `FeatureMap`
capability-based: a missing host capability is `undefined`, and features usually enter
`FeatureMap` when documented on at least two hosts. That fits imperative bridge APIs
(`haptics`, `storage`, `qr`, `share`), where callers branch explicitly when absent.
`FeatureMap.dialog` is the recorded exception: native dialogs exist on Telegram only, while
`createControls` still offers a dialog surface with an application fallback on every host.

However, applications that ship across Telegram, VK, MAX, and standalone PWA/browser run into two
classes of UI-adjacent capabilities where scattering `if (platform === ...)` checks across every
screen is harmful, while shipping an opinionated UI kit violates [CONCEPTION.md](../conception.md):

1. **Host chrome** (`backButton`, `mainButton`, `secondaryButton`, `dialog`): some hosts render
   native chrome outside the DOM, while other mini-app hosts and PWAs have none and must render
   an application-owned DOM control instead.
2. **Layout/environment signals** (`safeArea`, `theme`): some hosts report native inset metrics
   (Telegram `safeAreaInset` + `contentSafeAreaInset`, VK `VKWebAppUpdateConfig.insets` /
   `VKWebAppUpdateInsets`), while MAX and standalone PWAs rely on CSS `env(safe-area-inset-*)`
   and/or application overrides.

Decision:

- **Keep `FeatureMap` factual and unchanged in principle.** `bridge.feature(name)` still returns
  `undefined` when the connected host does not natively provide a capability. Never turn missing
  features into silent no-ops.
- **Keep unibridge UI-kit-free.** Neither `@unibridge/core` nor framework packages ship visual
  buttons, modals, or CSS themes.
- **Public umbrella naming is `controls`** (`createControls`, `useControl`, `<ControlSlot>`,
  `ControlMode`) — not `chrome` — to avoid confusion with the Google Chrome browser. Screen hooks
  stay flat: `useBackButton`, `useMainButton`, `useSecondaryButton`, `useDialog`.
- **Put headless controllers in `@unibridge/core` (framework-agnostic).** Entry point:
  `createControls(bridge, options?)`. For host controls (`backButton`, `mainButton`,
  `secondaryButton`, `dialog`), expose pure TypeScript external stores (`subscribe` + immutable
  `getSnapshot` + LIFO ownership stack / FIFO dialog queue + `'pending' | 'native' | 'fallback'`
  mode). When the connected adapter supplies a native driver, the controller drives the host and
  suppresses fallback rendering; when absent, it exposes the normalized state and action handler
  for the application's fallback renderer.
- **Preserve single-platform bundle isolation.** Native button drivers (`MainButton` /
  `SecondaryButton`) attach inside Telegram's lazy adapter onto `AdapterSession.drivers`, never via
  static imports in the controller. Single-platform Vite builds (`build:vk`, `build:max`,
  `build:telegram`) continue to drop unused hosts.
- **Use Inversion of Control (IoC) in framework packages.** Each framework adapter binds the same
  core stores to its native reactivity and slot primitives:
  - `@unibridge/react`: `useSyncExternalStore` (with SSR `getServerSnapshot`), Provider fallback
    registry or layout `<ControlSlot>` / render-prop, and headless hooks. `<ControlSlot>` renders
    `null` when `mode !== 'fallback'` or the control is inactive.
  - `@unibridge/vue`: `shallowRef` + `onScopeDispose`, `provide`/`inject` plugin or provider with
    idiomatic named scoped slots (`#mainButton="state"`), component registry, and composables.
- **Resolve `safeArea` in layers.** Precedence: developer override → live host insets (Telegram,
  VK) → CSS `env(safe-area-inset-*)` (MAX, browser/PWA). Expose both a reactive snapshot API and
  an opt-in CSS custom property sync (`--ub-safe-top` / `-right` / `-bottom` / `-left`) to prevent
  double padding and avoid re-renders on layout changes.
- **Keep non-fallback platform-only APIs on `nativeOf`.** Social, account, and payment flows
  (`openInvoice`, `VKWebAppShowOrderBox`, `shareToStory`, etc.) do not get synthetic fallbacks.

Consequences:

- Screen components declare intent once (`useMainButton`, `useBackButton`, `useSafeArea`) and work
  identically in Telegram, VK, MAX, and standalone PWA.
- Applications supply their own design-system components once at the shell/provider boundary.
- React and Vue share the same core stores, ownership of created bridges, and fallback slots.
  React throws `invalid_argument` if the provider `bridge` prop identity changes after mount.
  Vue reads that prop once in `setup` and does not throw.
- Full design specification and framework blueprints live in
  [docs/architecture/fallback-providers.md](../architecture/fallback-providers.md).
