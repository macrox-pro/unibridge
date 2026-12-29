# ARCHITECTURE

## Repository layout

```
packages/
  core/                  @unibridge/core
    src/
      types.ts           Universal types, FeatureMap, adapter contracts, control types
      bridge.ts          createBridge(): detection, connect, state store, feature access
      controls/          createControls(): LIFO buttons + FIFO dialog headless stores
      environment.ts     Captures window/location/sessionStorage (fakeable in tests)
      errors.ts          UnibridgeError + codes
      utils.ts           Script loader, media-query theme helper
      theme.ts           Telegram themeParams slots, syncThemeCss, CSS name resolution
      safe-area.ts       Layered safe-area resolver + CSS sync
      viewport.ts        Viewport validation, per-axis resolver, browser reader, snapshot store
      fullscreen.ts      Source-scoped fullscreen store, browser target reader, session composition
      storage.ts         Storage validation shared by device/cloud/secure storage
      dialog.ts          Dialog request validation
      share.ts           Share request validation
      location.ts        Location normalization
      platforms/
        index.ts         getBuiltinPlatforms(): reads compile-time flags
        <id>.ts          PlatformDefinition: detect() + lazy load()
        <id>.adapter.ts  Adapter: connect() -> launch info + features + drivers? + native SDK
        vk.adapter.ts      VK Bridge adapter; OK is the same bridge with a smaller feature set
        browser.ts       Fallback adapter for plain browsers (static import, ADR 0008)
      vite/index.ts      unibridge() Vite plugin (entry "@unibridge/core/vite")
      mock/index.ts      createMockBridge() for DEV / e2e (entry "@unibridge/core/mock")
  react/                 @unibridge/react: UnibridgeProvider, ControlSlot, control hooks
  vue/                   @unibridge/vue: createUnibridge plugin, UnibridgeProvider, ControlSlot, composables
  signed-payload/        @unibridge/signed-payload: Node verifySignedPayload (zero runtime deps)
apps/playground/         Demo app; builds the four bundle-checked variants plus the Pages build
e2e/                     Playwright: built-variant smoke + mock-host flows
scripts/                 check-bundles, check-release-tag, check-site, publish-packages, build-pages, build-info, clean
docs/                    agent workflow, platform mapping, plans, ADRs
```

## Runtime flow

```ts
const bridge = createBridge(options)
// env = createEnvironment()
// definition = the first platform whose detect(env) is true   (sync, cheap)
// -> the platform id is known immediately, or it is the "browser" fallback

await bridge.connect() // async, once
// adapter = await definition.load()                       (dynamic import)
// session = await adapter.connect({ env, sdkUrls })       (load SDK, read launch, build features)
// state: idle -> connecting -> ready | error
```

`BridgeState` is an immutable snapshot replaced on every change. `subscribe` and `getState`
have the shape `useSyncExternalStore` needs, so the React layer is a thin wrapper. `dispose()`
notifies subscribers with the `idle` snapshot, aborts an in-flight `connect()` (its promise
rejects `not_connected`, a session arriving late is disposed), and keeps subscriptions;
`connect()` retries after a failed attempt.

## Contracts

- `PlatformDefinition { id, detect(env), load() }`: registration record. `detect` is
  synchronous and cheap; `load` returns the adapter lazily.
- `PlatformAdapter { id, connect(ctx) }` resolves to
  `AdapterSession { launch, features, drivers?, native, dispose? }`. Adapters that register
  host listeners (Telegram `themeChanged` / `viewportChanged` / `fullscreenChanged`, VK
  theme/insets/config events, browser viewport resize) release them in `dispose()`; core's
  fullscreen composition releases host subscriptions and the document `fullscreenchange`
  listener when the session disposes.
- `FeatureMap`: lifecycle, links, haptics, backButton, closingConfirmation, theme, storage,
  cloudStorage, secureStorage, phone, dialog, qr, share, location, safeArea, viewport,
  fullscreen. Adapters fill only the features the live client supports (version gates are
  applied there).
- `viewport`: framework-free `{ width, height } | undefined` CSS-pixel snapshots via
  `get()`/`subscribe()`. Adapters supply valid host dimensions (Telegram height, MAX async
  snapshot, VK web config, browser source); React/Vue `useViewport` and provider/plugin
  `viewport` overrides resolve each axis override → host → browser. `viewport.ts` is shared
  core-only logic (no adapter imports), so single-platform bundle isolation is unchanged.
- `fullscreen`: source-scoped `{ fullscreen, scope } | undefined` snapshots via
  `get()`/`subscribe()` (`host-shell`, `host-placement`, `document-target`) plus optional
  `request()` / `exit()` controls. Host adapters own
  their scope and reading (Telegram 8.0+ runtime boolean gated by version; VK config
  `integration` with pre-init subscription and stale-response guard; MAX/OK have no host
  source). Core `fullscreen.ts` composes host-first/host-only/browser-only policies, routes
  commands to an active source and falls back to available browser controls, and observes the
  browser target against `document.fullscreenElement` with stable snapshots and listener
  cleanup; React/Vue
  `useFullscreen` bind SSR/hydration-safe state while `useFeature('fullscreen')` exposes
  operations. Browser requests preserve user activation when called from a click handler
  (ADR 0011, superseding ADR 0010). Keyboard visibility is not a universal feature.
- `createControls(bridge)`: framework-free host-control stores (`backButton`, `mainButton`,
  `secondaryButton`, `dialog`) with `'pending' | 'native' | 'fallback'` modes. Telegram attaches
  `MainButton` / `SecondaryButton` drivers on `AdapterSession.drivers` inside its lazy adapter.
- `@unibridge/react` exports `useControl`, `useMainButton`, `useSecondaryButton`, `useDialog`,
  upgraded `useBackButton`, `<ControlSlot>`, and `UnibridgeProvider` `fallbacks` / `controls`.
- `@unibridge/vue` mirrors that surface with `createUnibridge()` (`provide`/`inject`),
  `<UnibridgeProvider>`, composables (`shallowRef` + `onScopeDispose`), and `<ControlSlot>`
  scoped slots (`#backButton`, `#mainButton`, `#secondaryButton`, `#dialog`).
- Platform-only call parameters pass through optional objects keyed by platform id
  (`OpenLinkOptions`, `HapticOptions`, `QrScanOptions`).
- `bridge.nativeOf(id)` returns the raw SDK for one platform (`NativeMap` values are `unknown`)
  and throws `platform_unavailable` when another platform is connected.
- `LaunchInfo`: normalised platform, OS, user, locale, start param, `extras`, plus
  `signedPayload` (`telegram-init-data`, `max-init-data`, `vk-launch-params`) for backend
  verification. Package: `@unibridge/signed-payload` (docs: `docs/platforms/signed-payload.md`).
  Not exported from core.

## Detection

| Platform | Signal                                                                                                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Telegram | URL hash has `tgWebAppData` or `tgWebAppPlatform`, or the same in sessionStorage `__telegram__initParams`                                                                                                                      |
| MAX      | URL hash (or sessionStorage) has `WebAppData` or `WebAppPlatform`                                                                                                                                                              |
| VK       | Query has `vk_app_id` and `sign`, including an OK host (`vk_client=ok` or `vk_platform` ending `_ok`). The raw query is cached in sessionStorage because in-app navigation drops it. `launch.extras.vk.client` is `ok` or `vk` |
| browser  | None of the above (fallback, can be disabled)                                                                                                                                                                                  |

## Build variants (single-platform bundles)

1. The `unibridge()` Vite plugin defines `__UNIBRIDGE_TELEGRAM__`, `__UNIBRIDGE_VK__`,
   `__UNIBRIDGE_MAX__` as booleans. Source of truth, in order: plugin option, `UNIBRIDGE_PLATFORMS` env
   (comma-separated), Vite `--mode` when it equals a platform id, otherwise all.
2. `getBuiltinPlatforms()` guards each platform with `typeof __FLAG__ === 'undefined' || __FLAG__`.
   Undefined (library consumed without the plugin) keeps the platform.
3. With a flag `false`, the bundler folds the condition, drops the definition, and the lazy
   `import()` of its adapter disappears, so the adapter chunk is not emitted.
4. `yarn check:bundles` fails if a variant contains another platform's marker string or
   lacks its own.

The VK bundle includes the OK-host branches, because OK is the same platform. The library itself
is built without the flags so consumers decide.

Playground scripts: `build:all`, `build:telegram`, `build:vk`, `build:max`, plus `build:pages`
for the GitHub Pages artifact.

Docs site: VitePress builds `docs/` into `site/` (`yarn docs:build`; `yarn pages:build` adds the
playground). A ```mermaid fence is rendered by `docs/.vitepress/theme/mermaid-diagram.ts`, which
imports mermaid dynamically, so only a page with a diagram downloads it. `yarn check:site` fails the
Pages build when the first page preloads more JS than its budget. The menu bar shows the package
version and, behind it, the commit and time of the build (`scripts/build-info.mjs`); the same values
are written to `site/build.json`.

## Packaging

- ESM only, `sideEffects: false`, Node `>=22.12`.
- Core builds with Vite library mode (entries `index`, `vite`, and `mock`), externalising
  `@vkontakte/*` and `vite`. Declarations come from `tsc --emitDeclarationOnly` into `dist/types`
  so the package build uses the same TypeScript 7 compiler as typecheck (ADR 0003).
- `@unibridge/react` externalises `react`, `react/jsx-runtime` and `@unibridge/*`.
- `@unibridge/vue` externalises `vue` and `@unibridge/*` (pure `.ts` with `defineComponent` + `h`; no SFC / `vue-tsc`).
- `@unibridge/signed-payload` is pure `tsc` (ESM `dist/index.js` + `dist/index.d.ts`), Node-only, zero runtime deps.
- Package exports point `types` at `dist/types` (or `dist/*.d.ts` for signed-payload) and `import` at `dist/*.js`; workspaces must be built before typechecking dependents (`yarn verify` orders this).

## Testing strategy

- Vitest + jsdom, running against sources through aliases (no build needed).
- Detection and adapters are tested with a fake `window` (`test-utils.ts`), and `@vkontakte/vk-bridge` is mocked.
- React hooks are tested with Testing Library against a fake platform.
- Vue composables / provider are tested with `@vue/test-utils` against a fake platform.
- Bundle content is verified by `scripts/check-bundles.mjs` on real build output (platform isolation, and the host-preview mock marker is present).
- Playwright covers built playground variants, host preview, and `?mock=` flows (`yarn test:e2e` inside `yarn verify`). The preview never activates inside a real mini-app WebView.
- Not covered automatically: behavior inside real Telegram, VK (including an OK host) and MAX clients. Check manually with the playground.

## Extending

Add a platform: create a `PlatformDefinition`, pass it in `createBridge({ platforms: [...getBuiltinPlatforms(), mine] })`.
Add a feature: augment `FeatureMap` via `declare module '@unibridge/core'` and fill it in the adapter.
Add another framework package: wrap `bridge.subscribe/getState` and the `createControls` stores; no core change needed.
Host chrome fallbacks and layered safe-area resolution (React, Vue, PWA): see `docs/architecture/fallback-providers.md` and `docs/decisions/0007-host-chrome-and-fallback-providers.md`.
