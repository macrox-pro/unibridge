# ADR 0007: Host chrome headless controllers and fallback providers

Status: accepted

Context: [ADR 0004](0004-capability-based-api.md) keeps `@unibridge/core`'s `FeatureMap` strictly
capability-based: a missing host capability is `undefined`, and features enter `FeatureMap` only
when documented on at least two hosts. That fits imperative bridge APIs (`haptics`, `storage`,
`qr`, `share`), where callers branch explicitly when absent.

However, applications that ship across Telegram, VK, MAX, and standalone PWA/browser run into two
classes of UI-adjacent capabilities where scattering `if (platform === ...)` checks across every
screen is harmful, while shipping an opinionated UI kit violates [CONCEPTION.md](../../CONCEPTION.md):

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
- **Put headless controllers in `@unibridge/core` (framework-agnostic).** For host chrome
  (`backButton`, `mainButton`, `secondaryButton`, `dialog`), expose pure TypeScript external stores
  (`subscribe` + immutable `getSnapshot` + LIFO ownership stack + `'pending' | 'native' | 'fallback'`
  mode). When the connected adapter supplies a native driver, the controller drives the host and
  suppresses fallback rendering; when absent, it exposes the normalized state and action handler
  for the application's fallback renderer.
- **Preserve single-platform bundle isolation.** Native chrome drivers attach inside each
  platform's lazy adapter (`<id>.adapter.ts`), never via static imports in the controller. Single-
  platform Vite builds (`build:vk`, `build:max`, `build:telegram`) continue to drop unused hosts.
- **Use Inversion of Control (IoC) in framework packages.** Each framework adapter binds the same
  core stores to its native reactivity and slot primitives:
  - `@unibridge/react`: `useSyncExternalStore` (with SSR `getServerSnapshot`), Provider fallback
    registry or layout `<ChromeSlot>` / render-prop, and headless hooks.
  - `@unibridge/vue`: `shallowRef` + `onScopeDispose`, `provide`/`inject` plugin or provider with
    idiomatic named scoped slots (`#main-button="state"`), component registry, and composables.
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
- React, Vue, and future frameworks share identical behavior, ownership rules, and test semantics.
- Full design specification and framework blueprints live in
  [docs/architecture/fallback-providers.md](../architecture/fallback-providers.md).
