# API reference

Canonical reference for the public API. When code and this page disagree, fix the code or this
page in the same change. `packages/core/src/docs-coverage.test.ts` fails when a value export of
`@unibridge/core` is missing here, and when selected public signatures on this page drift from
the implementation.

## `@unibridge/core`

### `createBridge(options?)`

Creates a bridge: detects the platform, loads its adapter lazily, exposes an immutable state
store shaped for `useSyncExternalStore`.

| Option      | Type                       | Meaning                                                                                                                                                                    |
| ----------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platforms` | `PlatformDefinition[]`     | Detection list in priority order; defaults to the built-ins of this build                                                                                                  |
| `fallback`  | `boolean` (default `true`) | Use the browser adapter when nothing is detected                                                                                                                           |
| `force`     | `AnyPlatformId`            | Skip detection. An id missing from `platforms` fails with `platform_not_detected`                                                                                          |
| `sdkUrls`   | `SdkUrls`                  | Override SDK script URLs; `false` means the page already loads the script                                                                                                  |
| `env`       | `Environment`              | Custom environment (tests) — build one with `createEnvironment(window?)`, which snapshots `window`, `rawSearch`, `rawHash`, parsed `search` / `hash`, and `sessionStorage` |

### `Bridge`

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

### Feature map

`lifecycle` (`ready`, `close`), `links.openLink(url, options?)` (`OpenLinkOptions`:
`telegram.tryInstantView`), `haptics` (`impact`, `notification`, `selection`; optional
`HapticOptions` with `max.disableVibrationFallback`), `backButton`,
`closingConfirmation.set(enabled)`, `theme` (`colorScheme()`, `colors()` — identity-stable
until the palette changes — `subscribe(handler)`), `storage` / `cloudStorage` /
`secureStorage` (`get`, `set`, `remove`, `limits`), `phone.request()`, `dialog` (`alert`,
`confirm`, `show` — Telegram-only FeatureMap entry; other hosts use the `createControls`
fallback), `qr.scan(options?)` (`QrScanOptions`: `hint`, `max.fileSelect`),
`share.share(request, options?)` (`ShareRequest` needs a non-empty `link` and/or `text`;
`ShareOptions.vk.userId`), `location.get()`, `safeArea` (`get`, `subscribe`).

Telegram rejects a QR `hint` longer than 64 characters with `invalid_argument`. Below Bot API
7.7 the Telegram scanner does not report closure, so `scan` stays pending until a code is
read. `assertDialog` requires a message of 1–256 characters, an optional title of at most 64,
at most 3 buttons, and button ids/text of at most 64; `default` and `destructive` buttons need
text. Per-host availability: [platforms/mapping](./platforms/mapping.md). Source of the
contracts: `packages/core/src/types.ts`.

### Launch data

`LaunchInfo`: `platform`, `os`, `clientVersion?`, `user?`, `startParam?`, `locale?`,
`signedPayload?` (`{ kind, raw }`), `extras?` (`telegram`, `max`, or `vk` fields). Client-side
user data is never trusted — verify `signedPayload` on a backend
([platforms/signed-payload](./platforms/signed-payload.md)).

### Errors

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

### Host controls

`createControls(bridge, options?)` returns headless stores for `backButton`, `mainButton`,
`secondaryButton`, `dialog`. Modes: `pending` (not ready), `native` (the host drives it),
`fallback` (render your own). Buttons expose a LIFO stack (`acquire` / `update` / `release`,
`registerSlot`, `hasActiveSlot`); dialogs expose FIFO `alert` / `confirm` / `show` plus
`registerSlot` / `registerRenderer` — a dialog slot counts as a renderer. Options:
`eagerFallback` (fallback immediately on `browser`), `fallbackOnError`. A fallback dialog without
a mounted renderer rejects `unsupported_feature`. `controls.dispose()` rejects queued dialogs
with `request_failed`; `attach()` / `detach()` manage the bridge subscription (StrictMode-safe).

### Theme and safe-area helpers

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

### Storage helpers

`createStorage(limits, backend)` wraps a raw backend. It validates key/value shape
(`maxKeyLength`, `keyPattern`, `maxValueSize` / `valueUnit`) and applies `emptyValueIsAbsent`
on read. `maxKeys` and `maxTotalBytes` are recorded on `limits` for the caller; the host
enforces those two. Violations of the checked fields reject with `invalid_argument` before
any host call. Source: `packages/core/src/storage.ts` and the comments on `StorageLimits` in
`packages/core/src/types.ts`.
`assertDialog(request)` and `assertShareRequest(request)` validate the corresponding payloads.

### `@unibridge/core/vite`

`unibridge({ platforms? })` defines the `__UNIBRIDGE_*__` flags. Resolution order: plugin
option → `UNIBRIDGE_PLATFORMS` (comma separated) → Vite `--mode` when it is a platform id → all
platforms.

### `@unibridge/core/mock`

`createMockBridge({ platform, host?, launch?, colorScheme?, themeColors?, safeArea?, features?, bridge? })`
builds a DEV bridge for any platform, including an OK host (`host: 'ok'`). `features` merges
into the mock `FeatureMap`. `bridge` is forwarded to `createBridge` (`env`, `sdkUrls`). There
is no `query` option. The playground `?mock=` URL flag is not a `createMockBridge` option
(`apps/playground/src/main.tsx`). Source: `packages/core/src/mock/index.ts`.

## `@unibridge/react`

`UnibridgeProvider` props: `bridge?` (read once; a changed identity throws `invalid_argument`),
`options?` (`createBridge`), `autoConnect?`, `safeArea?` (`{ insets?, cssVars? }`), `theme?`
(`{ cssVars? }`), `controls?`, `fallbacks?`. The provider disposes a bridge it created on
unmount; an app-owned bridge is left connected.

Hooks: `useBridge`, `useBridgeState`, `useLaunch`, `useFeature(name)`, `useColorScheme`,
`useThemeColors` (value-stable snapshot), `useSafeArea`, `useBackButton(handler, enabled?)`,
`useMainButton(config | null)`, `useSecondaryButton(config | null)`, `useDialog`, `useControl(name)`.
`<ControlSlot name render>` registers during the commit phase and renders `null` outside
`fallback` mode; a mounted slot suppresses the provider's duplicate fallback.

## `@unibridge/vue`

`createUnibridge(options)` plugin (skips auto-connect during SSR; disposes owned state on app
unmount), `<UnibridgeProvider>` (props `bridge?`, `options?`, `autoConnect?`, `safeArea?`,
`theme?`, `controls?`, `fallbacks?`; scoped slots `#backButton`, `#mainButton`,
`#secondaryButton`, `#dialog`), and composables: `useBridge`, `useBridgeState`, `useLaunch`,
`useFeature`, `useColorScheme`, `useThemeColors`, `useSafeArea`, `useBackButton(handler,
enabled?)`, `useMainButton(config)`, `useSecondaryButton(config)`, `useDialog`, `useControl(name)`,
plus `<ControlSlot name>`.

Vue reads `bridge` once in `setup` and keeps that instance. A later identity change does not throw;
React throws `invalid_argument` in the same situation. Keep the Vue `bridge` prop stable after
the first render.

## `@unibridge/signed-payload`

`verifySignedPayload(payload, secret, { now, maxAgeSeconds })` →
`{ ok: true, fields }` with only authenticated data (for `vk-launch-params` that means the
`vk_*` parameters), or `{ ok: false, reason: 'malformed' | 'bad_signature' | 'expired' }`.
Node-only; recipes: [platforms/signed-payload](./platforms/signed-payload.md).
