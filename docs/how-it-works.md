# How it works

## Runtime flow

```ts
const bridge = createBridge(options)
// env = createEnvironment()
// definition = the first platform whose detect(env) is true   (sync, cheap)
// -> the platform id is known immediately, or it is the "browser" fallback

await bridge.connect() // async, once
// adapter = await definition.load()                       (dynamic import)
// session = await adapter.connect({ env, sdkUrls, timeouts }) (load SDK, read launch, build features)
// state: idle -> connecting -> ready | error
```

`BridgeState` is an immutable snapshot replaced on every change. `subscribe` and `getState`
have the shape `useSyncExternalStore` needs, so the React layer is a thin wrapper. Vue binds
the same stores with `shallowRef` and `onScopeDispose`.

## Contracts

- `PlatformDefinition { id, detect(env), load() }`: registration record. `detect` is
  synchronous and cheap; `load` returns the adapter lazily.
- `PlatformAdapter { id, connect(ctx) }` resolves to
  `AdapterSession { launch, features, drivers?, native, dispose? }`.
- `FeatureMap`: lifecycle, links, haptics, backButton, closingConfirmation, theme, storage,
  cloudStorage, secureStorage, phone, dialog, qr, share, location, safeArea. Adapters fill only the
  features the live client supports (version gates are applied there).
- `createControls(bridge)`: framework-free host-control stores (`backButton`, `mainButton`,
  `secondaryButton`, `dialog`) with `'pending' | 'native' | 'fallback'` modes.
- `@unibridge/react` and `@unibridge/vue` wrap those stores with hooks / composables,
  `<ControlSlot>`, and provider `fallbacks` / `controls`.
- Platform-only call parameters pass through optional objects keyed by platform id
  (`OpenLinkOptions`, `HapticOptions`, `QrScanOptions`).
- `bridge.nativeOf(id)` returns the raw SDK for one platform. Built-in `NativeMap` values are
  `unknown`. The call throws `platform_unavailable` when another platform is connected.
- `LaunchInfo`: normalised platform, OS, user, locale, start param, `extras`, plus
  `signedPayload` for backend verification via `@unibridge/signed-payload`. See
  [Signed payload](./platforms/signed-payload.md).

## Detection

| Platform | Signal                                                                                                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Telegram | URL hash has `tgWebAppData` or `tgWebAppPlatform`, or the same in sessionStorage `__telegram__initParams`                                                                                                                      |
| MAX      | URL hash (or sessionStorage) has `WebAppData` or `WebAppPlatform`                                                                                                                                                              |
| VK       | Query has `vk_app_id` and `sign`, including an OK host (`vk_client=ok` or `vk_platform` ending `_ok`). The raw query is cached in sessionStorage because in-app navigation drops it. `launch.extras.vk.client` is `ok` or `vk` |
| browser  | None of the above (fallback, can be disabled)                                                                                                                                                                                  |

## Single-platform builds

Getting-started Vite config (`unibridge()` keeps every adapter):
[Quick start](./index.md#quick-start). Consumer recipe (the three ways to select a platform,
browser fallback): [Packages](./packages.md#single-platform-builds).

1. The `unibridge()` Vite plugin defines `__UNIBRIDGE_TELEGRAM__`, `__UNIBRIDGE_VK__`,
   `__UNIBRIDGE_MAX__` as booleans. Source of truth, in order: plugin option,
   `UNIBRIDGE_PLATFORMS` env (comma-separated), Vite `--mode` when it equals a platform id,
   otherwise all.
2. With a flag `false`, the bundler drops that platform's definition and its lazy adapter
   `import()`, so the adapter chunk is not emitted. A Telegram-only build therefore cannot
   detect VK or MAX.
3. A `vk` build keeps the VK adapter, which also serves OK.
4. The browser adapter is not behind those flags. It stays in the bundle. `fallback: false`
   only skips using it at runtime when no mini-app host matches.

## Extending

Add a platform: create a `PlatformDefinition`, pass it in
`createBridge({ platforms: [...getBuiltinPlatforms(), mine] })`.
Add a feature: augment `FeatureMap` via `declare module '@unibridge/core'` and fill it in the
adapter.

Host controls without native buttons: [Host controls and fallbacks](./architecture/fallback-providers.md).
