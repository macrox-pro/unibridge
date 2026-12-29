# Core API

`@unibridge/core` is the framework-free bridge. Features live on [Features](./features.md).
React and Vue bindings are on [React](./react.md) and [Vue](./vue.md).

## `createBridge(options?)`

Creates a bridge: detects the platform, loads its adapter lazily, exposes an immutable state
store shaped for `useSyncExternalStore`.

| Option       | Type                         | Meaning                                                                                                                                                                                                                                                                                                                   |
| ------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platforms`  | `PlatformDefinition[]`       | Detection list in priority order; defaults to the built-ins of this build                                                                                                                                                                                                                                                 |
| `fallback`   | `boolean` (default `true`)   | Use the browser adapter when nothing is detected                                                                                                                                                                                                                                                                          |
| `force`      | `AnyPlatformId`              | Skip detection. An id missing from `platforms` fails with `platform_not_detected`                                                                                                                                                                                                                                         |
| `sdkUrls`    | `SdkUrls`                    | Override SDK script URLs; `false` means the page already loads the script                                                                                                                                                                                                                                                 |
| `env`        | `Environment`                | Custom environment (tests) — build one with `createEnvironment(window?)`, which snapshots `window`, `rawSearch`, `rawHash`, parsed `search` / `hash`, and `sessionStorage`                                                                                                                                                |
| `fullscreen` | `false \| FullscreenOptions` | Source-scoped fullscreen state and optional controls. Omitted means `host-first` with browser fallback; `false` removes `FeatureMap.fullscreen`. `FullscreenOptions`: `policy?: 'host-first' \| 'host-only' \| 'browser-only'` (default `'host-first'`), `resolveBrowserTarget?: (document: Document) => Element \| null` |

`resolveBrowserTarget(document)` resolves the application element compared by identity with `document.fullscreenElement`; it defaults to `document.documentElement`, and returning `null` keeps the target unresolved until it can be read. With an eligible browser document, candidate controls remain available while the target is unresolved; an operation rejects with `unsupported_feature` until the target and concrete API are available. Under `host-first`, a true snapshot makes `request()` idempotent and routes `exit()` to that snapshot's source; with no active source, commands prefer host controls and fall back to browser controls. A read-only host placement cannot be exited through the browser API. For state, a true host reading wins; a true browser-target reading is reported as `document-target`; otherwise a known host reading is preferred. `host-only` never reads or calls the DOM, `browser-only` ignores host readings and controls, and missing or permission-blocked Fullscreen APIs stay unknown rather than `false`. Browser `request()` must be called from a user gesture. See [Features](./features.md#fullscreen).

## `Bridge`

| Member                       | Behaviour                                                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `platform`                   | Detected id, or `undefined` when nothing matched and `fallback` is off                                                                                                   |
| `getState()` / `subscribe()` | Immutable `BridgeState` snapshots; subscribers survive `dispose()`                                                                                                       |
| `connect()`                  | Shares one in-flight attempt; retries after a failure; after `dispose()` rejects `not_connected` and a later call starts fresh                                           |
| `launch`                     | `LaunchInfo`; throws `not_connected` before `connect()` resolves                                                                                                         |
| `supports(name)`             | `false` when the feature is absent, including before `connect()`                                                                                                         |
| `feature(name)`              | The feature or `undefined` — never a silent no-op, never a throw. Before `connect()` it returns `undefined`                                                              |
| `require(name)`              | The feature or throws `unsupported_feature`; before `connect()` throws `not_connected`                                                                                   |
| `native()`                   | Raw SDK handle of the connected platform (`unknown` unless the caller supplies a type argument). Throws `not_connected` before connect                                   |
| `nativeOf(id)`               | Raw SDK handle for that platform id. Built-in `NativeMap` values are `unknown`. Throws `not_connected` before connect, or `platform_unavailable` on a different platform |
| `dispose()`                  | Drops the session, aborts an in-flight `connect()`, notifies subscribers with the `idle` snapshot; `connect()` can start again                                           |

`definePlatform({ id, detect, load })` registers a custom platform; `getBuiltinPlatforms()`
returns the enabled built-ins (`telegramPlatform`, `vkPlatform`, `maxPlatform`).

## Launch data

`LaunchInfo`: `platform`, `os`, `clientVersion?`, `user?`, `startParam?`, `locale?`,
`signedPayload?` (`{ kind, raw }`), `extras?` (`telegram`, `max`, or `vk` fields). Client-side
user data is never trusted — verify `signedPayload` on a backend
([platforms/signed-payload](../platforms/signed-payload.md),
[signed-payload API](./signed-payload.md)).

## Errors

| `UnibridgeError.code`   | When                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `platform_not_detected` | Nothing detected and the fallback is off, or `force` is unregistered                          |
| `platform_unavailable`  | Adapter connect failed, or `nativeOf` id mismatch                                             |
| `sdk_load_failed`       | The SDK script failed to load or the global stayed absent                                     |
| `not_connected`         | `launch` / `require` / `native` / `nativeOf` before `connect()`, or a disposed in-flight call |
| `unsupported_feature`   | `require` on a missing feature; fallback dialog without a renderer                            |
| `user_declined`         | The user refused a phone, location, or QR request                                             |
| `request_failed`        | The host call failed for another reason, or controls were disposed                            |
| `invalid_argument`      | Validation rejected an argument before any host call                                          |

`isUnibridgeError(error)` narrows safely; platform failures keep the original error in `cause`.

## Host controls

`createControls(bridge, options?)` returns headless stores for `backButton`, `mainButton`,
`secondaryButton`, `dialog`. Modes: `pending` (not ready), `native` (the host drives it),
`fallback` (render your own). Buttons expose a LIFO stack (`acquire` / `update` / `release`,
`registerSlot`, `hasActiveSlot`); dialogs expose FIFO `alert` / `confirm` / `show` plus
`registerSlot` / `registerRenderer` — a dialog slot counts as a renderer. Options:
`eagerFallback` (fallback immediately on `browser`), `fallbackOnError`. A fallback dialog without
a mounted renderer rejects `unsupported_feature`. `controls.dispose()` rejects queued dialogs
with `request_failed`; `attach()` / `detach()` manage the bridge subscription (StrictMode-safe).

## Theme and safe-area helpers

- `syncThemeCss(bridge, target, options?)` writes host colors as CSS custom properties and
  returns an unbind function; `resolveThemeCssNames(platform, options?)` takes a platform id
  (or `null` / `undefined`) and resolves names; `true` → `--ub-theme-*`, or
  `{ prefix, vars, platforms }`. Source: `packages/core/src/theme.ts`.
- `resolveSafeArea({ host, override, css })` layers override → host → CSS `env()`;
  `readCssSafeArea(win?)` reads `env(safe-area-inset-*)` from a `Window` and returns
  `undefined` without a window/document; `syncSafeAreaCss(bridge, target, insets?)` writes
  `--ub-safe-*` and unbinds; `ZERO_INSETS`, `clampVkInsets` are exposed for custom resolvers.
  Source: `packages/core/src/safe-area.ts`.
- `mapTelegramThemeParams(params)` maps a Telegram `themeParams` object onto the universal
  slots; `TELEGRAM_THEME_PARAM_SLOTS` and `THEME_COLOR_SLOTS` list the slot names.

## Viewport helpers

- `resolveViewport({ override, host, browser })` resolves each axis independently with
  precedence override → host → browser and returns a complete `ViewportSnapshot`
  (`{ width, height }`, CSS pixels) or `undefined`; only finite positive dimensions are
  accepted.
- `readBrowserViewport(win?)` reads `window.visualViewport` when both dimensions are usable,
  otherwise `window.innerWidth` / `window.innerHeight`; it returns `undefined` without a
  window or valid pair. Source: `packages/core/src/viewport.ts`.

## Storage helpers

`createStorage(limits, backend)` wraps a raw backend. It validates key/value shape
(`maxKeyLength`, `keyPattern`, `maxValueSize` / `valueUnit`) and applies `emptyValueIsAbsent`
on read. `maxKeys` and `maxTotalBytes` are recorded on `limits` for the caller; the host
enforces those two. Violations of the checked fields reject with `invalid_argument` before
any host call. Source: `packages/core/src/storage.ts` and the comments on `StorageLimits` in
`packages/core/src/types.ts`.
`assertDialog(request)` and `assertShareRequest(request)` validate the corresponding payloads.

## `@unibridge/core/vite`

`unibridge({ platforms? })` defines the `__UNIBRIDGE_*__` flags. Resolution order: plugin
option → `UNIBRIDGE_PLATFORMS` (comma separated) → Vite `--mode` when it is a platform id → all
platforms.

## `@unibridge/core/mock`

`createMockBridge({ platform, host?, launch?, colorScheme?, themeColors?, safeArea?, viewport?, fullscreen?, features?, bridge? })`
builds a bridge for any platform, including an OK host (`host: 'ok'`). `features` merges
into the mock `FeatureMap`; passing `{ viewport: undefined }` or `{ fullscreen: undefined }`
omits that mock feature. `viewport` sets a deterministic `{ width, height }` fixture (default
`{ width: 390, height: 844 }`); the mock never reads ambient browser dimensions. The returned
mock viewport feature also has a `publish(value)` helper (`MockViewportFeature`) for
deterministic updates in tests and previews. `fullscreen` sets a deterministic scoped host
fixture on Telegram (`host-shell`, default `false`) and VK (`host-placement`, default `false`);
MAX, OK and browser have no host fixture and use the browser fallback only. Mock host updates
use the typed `bridge.native<MockNative>().publishFullscreen(value)` helper, accepting known
snapshots or `undefined` for unknown (`MockNative` is exported from `@unibridge/core/mock`).
`bridge` is forwarded to `createBridge` (`env`, `sdkUrls`, `fullscreen`). There
is no `query` option. The playground host switcher and `?mock=` URL flag are playground UI,
not a `createMockBridge` option (`apps/playground/src/main.tsx`). Mock `browser` has no
mini-app user. Telegram mock includes `phone` (`request()` resolves `{}`) and `qr`
(`scan()` returns `mock-qr`). Source: `packages/core/src/mock/index.ts`.
