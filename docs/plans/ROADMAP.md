# Roadmap

Ordered backlog. The human reorders; the planner turns the top item into a task file.

## Done (v0 foundation)

- Monorepo: Yarn 4 + node_modules, Vite 8, TypeScript 7, Vitest, oxlint, prettier.
- Core: types, bridge, detection, adapters for Telegram, MAX, VK (OK is the same bridge), browser fallback.
- Vite plugin and four bundle-checked playground variants (`all`, `telegram`, `vk`, `max`) with bundle check.
- React: provider and hooks.

## Done (universal contract slice)

- Split `storage` / `cloudStorage` / `secureStorage` with `createStorage` validation.
- Platform options (`telegram.tryInstantView`, `max.disableVibrationFallback`, `max.fileSelect`).
- `launch.extras`, `nativeOf` (built-in handles are `unknown`), `dialog`, `qr`.
- Per-platform method docs and ADR 0005.

## Done (signedPayload recipes)

- Documented backend verification for `telegram-init-data`, `max-init-data`, `vk-launch-params`.
- Executable example later promoted to `@unibridge/signed-payload` (not a core export).

## Done (feature growth: share)

- `FeatureMap.share` for link/text: MAX `shareContent` (mobile), VK/OK `VKWebAppShare`.
- Telegram stays absent (`shareMessage` / `shareToStory` are different APIs).

## Done (host chrome & fallback providers architecture)

- Architecture guide (`docs/architecture/fallback-providers.md`) and [ADR 0007](../decisions/0007-host-chrome-and-fallback-providers.md) covering framework-agnostic headless controllers, IoC fallback providers/slots for React and Vue, and layered safe-area resolution for mini-apps + PWA.

## Done (feature growth: location)

- `FeatureMap.location` one-shot fix: Telegram `LocationManager` (>= 8.0), VK `VKWebAppGetGeodata`, browser `navigator.geolocation`.
- Absent on OK host and MAX (no WebApp geolocation API).

## Done (safe-area insets)

- `FeatureMap.safeArea` host layers: Telegram `safeAreaInset` + `contentSafeAreaInset` (>= 8.0); VK/OK iOS `VKWebAppUpdateConfig.insets` / `VKWebAppUpdateInsets` (bottom > 150 clamped to 0).
- Layered resolver + `syncSafeAreaCss` + React `useSafeArea` / provider `safeArea` (override → host → CSS `env()`). Absent as a host feature on MAX and browser.

## Done (host controls & React fallback providers)

- `createControls(bridge)` in `@unibridge/core`: LIFO `backButton` / `mainButton` / `secondaryButton`, FIFO `dialog`, modes `pending|native|fallback`.
- Telegram `MainButton` / `SecondaryButton` (>= 7.10) attached as `AdapterSession.drivers` inside the lazy adapter (not FeatureMap).
- `@unibridge/react`: `useControl`, `useMainButton`, `useSecondaryButton`, `useDialog`, LIFO `useBackButton`, `<ControlSlot>`, provider `fallbacks` / `controls`.

## Done (release automation)

- GitHub Actions CI (`yarn verify`) and tag-triggered Release workflow (`vX.Y.Z` → npm publish with provenance for every public package: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue`, and `@unibridge/signed-payload`). Vue and signed-payload joined the same workflow when those packages shipped.
- Docs: [docs/release.md](../release.md) (Trusted Publisher / `NPM_TOKEN`, release steps).

## Done (Vue parity)

- `@unibridge/vue`: `createUnibridge` plugin, `<UnibridgeProvider>`, composables
  (`shallowRef` + `onScopeDispose`), `<ControlSlot>` scoped slots, same `createControls` stores.

## Done (mock host + Playwright)

- `@unibridge/core/mock` (`createMockBridge`) for telegram/vk/ok/max/browser; playground host switcher and `?mock=` outside real mini-app WebViews.
- Playwright e2e (built variant smoke + mock flows) inside `yarn verify`.

## Done (signed-payload package)

- `@unibridge/signed-payload`: zero-dep Node package (`node:crypto`) with `verifySignedPayload`.
- Example directory removed; docs and release wiring updated.

## Done (joint 0.2.0)

- Version lock bump to `0.2.0` across core / react / vue / signed-payload; first CI publish
  that includes the new packages (after Trusted Publisher bootstrap).

## Done (joint 0.3.0)

- `theme.colors()` + `syncThemeCss` / React+Vue `useThemeColors` and `theme.cssVars` (Telegram
  ThemeParams slots; other hosts `undefined`).
- Telegram `cloudStorage` empty get → absent (`emptyValueIsAbsent`).
- Playground: Copy report, storage feedback, host-scoped Actions, back/main off by default.

## Done (GitHub Pages docs + playground)

- VitePress docs site + playground `all` variant on project Pages
  (`https://macrox-pro.github.io/unibridge/`, playground at `/playground/`).
- Workflow `.github/workflows/pages.yml`. Human one-time: Settings → Pages → Source = GitHub Actions
  (see [docs/release.md](../release.md)).

## Done (audit hardening, 2026-12-20)

- Bridge lifecycle: `dispose()` aborts an in-flight connect, notifies subscribers, and late
  sessions are disposed; `connect()` retries after a failure; `force` never falls back to browser.
- Telegram releases `themeChanged` on dispose; VK launch requires a non-empty `sign` and reads
  `startParam` from the environment snapshot.
- `verifySignedPayload` returns only signed `vk_*` parameters for `vk-launch-params`.
- React/Vue: providers dispose what they create, `ControlSlot` registers before paint, button
  hooks no longer re-drive native drivers for equal configs; SSR tests via `renderToString`.
- Tooling: idempotent publish script, SHA-pinned Actions + Dependabot, portable scripts,
  `UNIBRIDGE_SITE_BASE`, Pages builds run lint and unit tests first.
- Docs: ADR 0008 (runtime footprint), canonical [API reference](../../docs/api.md), agent-doc
  gate lists include e2e.

## Done (scoped fullscreen state and controls, 2026-12-29)

- `FeatureMap.fullscreen`: source-scoped `{ fullscreen, scope } | undefined` snapshots with
  stable identity and boolean/scope/knownness change notifications (`host-shell`,
  `host-placement`, `document-target`), plus optional `request()` / `exit()` Promise controls.
  `CreateBridgeOptions.fullscreen` supports `false`, `host-first` default / `host-only` /
  `browser-only` policies and `resolveBrowserTarget`.
- Telegram maps Bot API 8.0+ runtime-boolean `isFullscreen` + `fullscreenChanged` to
  `host-shell` (default false below 8.0 is not a host reading) and maps host commands/failure
  events to common controls; VK maps
  `VKWebAppGetConfig`/`VKWebAppUpdateConfig` `integration` (`fullscreen`/`popup_fullscreen` →
  true, `content`/`popup` → false, missing/unrecognized unknown) to `host-placement` with a
  pre-init subscription, stale-initial protection and partial-update preservation; OK and MAX
  have no host commands. Browser compares `document.fullscreenElement` by identity with the
  configured target (default `documentElement`), listens to `fullscreenchange`, and supplies
  controls when supported; missing/blocked APIs or unresolved targets are unknown (not PWA
  display-mode). Host-first falls back to browser commands when the host command is absent.
- Core composes sources without platform-ID branching and cleans up host/document listeners;
  React/Vue `useFullscreen` (provider/plugin `options.fullscreen` pass-through) expose stable
  SSR/hydration-safe `undefined` state with updates and cleanup. Mock fixtures/events use
  `native.publishFullscreen(value)` on host identities only; playground capability report
  lists `fullscreen`; Actions has Enter/Exit buttons and preserves the browser user gesture.
- ADR 0011 supersedes ADR 0010; AGENTS.md records the cross-platform source-aware design rule.
- Real-client fullscreen checks (Telegram old/new behavior, command success/failure, VK placement
  and browser commands, MAX/OK permission-dependent fallback, browser target/blocked iframe, PWA
  display-mode independence) remain pending in
  [manual-verification.md](../platforms/manual-verification.md).

## Done (viewport contract, 2026-12-29)

- `FeatureMap.viewport`: synchronous `get()` / `subscribe()` snapshots of
  `{ width, height } | undefined` in CSS pixels (complete valid positive pair only).
  Telegram `viewportHeight` + `viewportChanged` (runtime-validated, stable/expanded fields stay
  on `nativeOf`); MAX one async `getViewportSize()` string snapshot (no documented resize
  event; late results ignored after dispose); VK `VKWebAppGetConfig` +
  `VKWebAppUpdateConfig` web dimensions with per-axis browser fallback; browser/PWA
  `visualViewport` else `innerWidth`/`innerHeight` with observed resize and SSR safety.
- `resolveViewport({ override, host, browser })` + `readBrowserViewport(win?)`; React/Vue
  `useViewport` with provider/plugin `viewport` override, value-stable snapshots, SSR and
  cleanup; mock deterministic fixture (`390×844`, `publish` helper, omit via `features`).
- Keyboard visibility deferred: no universal keyboard `FeatureMap` entry in this slice
  (`safeArea` is layout-only; Telegram `hideKeyboard()` is a command). The earlier fullscreen
  deferral (ADR 0009) is superseded by ADR 0010 and the scoped fullscreen state section above.
- Real-client viewport checks (Telegram resize/expand timing, MAX snapshot/rotation, VK/OK
  web config, browser/PWA resize) remain in [manual-verification.md](../platforms/manual-verification.md).

## Next

_(empty — pick from Later or a new slice)_

## Later

- Human checklist in real clients. The console and `docs/platforms/manual-verification.md` are
  published; what remains manual is executing the checklist inside real Telegram, VK (OK), MAX
  clients and recording Pass/Fail.
- Payments: Telegram `openInvoice` vs VK pay/order boxes; no shared model yet ([CONCEPTION.md](../../CONCEPTION.md) non-goal until clear).
- Examples per platform, size budget gate per variant.
