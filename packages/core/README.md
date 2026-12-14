# @unibridge/core

Framework-free core of [unibridge](../../README.md): one typed API over Telegram, VK
(including OK) and MAX mini-app hosts, with a browser fallback. No React, no DOM-framework code.

> Status: v0. Published to npm under `@unibridge/core` from git tags (see
> [docs/release.md](../../docs/release.md)). ESM only, Node `>=22.12` for tooling.

## What it provides

- `createBridge()`: platform detection, lazy adapter loading, an immutable state store
  (`getState` / `subscribe`, shaped for `useSyncExternalStore`).
- Universal features through `bridge.feature(name)`: `lifecycle`, `links`, `haptics`,
  `backButton`, `closingConfirmation`, `theme`, `storage`, `cloudStorage`, `secureStorage`,
  `phone`, `dialog`, `qr`, `share`, `location`, `safeArea`.
- `createControls(bridge)`: headless host-control stores with app-owned fallbacks.
- Safe-area helpers: `resolveSafeArea`, `readCssSafeArea`, `syncSafeAreaCss`.
- `@unibridge/core/vite`: Vite plugin for single-platform bundles.
- `UnibridgeError` with stable `code` values and `isUnibridgeError`.

## Usage

```ts
import { createBridge, isUnibridgeError } from '@unibridge/core'

const bridge = createBridge()
const launch = await bridge.connect() // idle -> connecting -> ready | error

launch.platform // 'telegram' | 'vk' | 'max' | 'browser'
launch.user // normalised user, if the host provides one
launch.signedPayload // raw payload; verify it on your backend

const haptics = bridge.feature('haptics') // undefined when unsupported
haptics?.impact('medium')

try {
  const phone = bridge.require('phone') // throws `unsupported_feature` when absent
  await phone.request()
} catch (error) {
  if (isUnibridgeError(error)) console.warn(error.code, error.message)
}

bridge.native() // raw SDK handle
bridge.nativeOf('telegram') // typed raw SDK; throws `platform_unavailable` on another host
```

| Method                      | Missing feature behaviour                  |
| --------------------------- | ------------------------------------------ |
| `bridge.feature(name)`      | returns `undefined`                        |
| `bridge.supports(name)`     | returns `false`                            |
| `bridge.require(name)`      | throws `unsupported_feature`               |
| any call before `connect()` | `launch` / `require` throw `not_connected` |

### Options

`createBridge({ platforms, fallback, force, sdkUrls, env })`: custom platform list, disable the
browser fallback, force a platform id, override or disable (`false`) SDK script URLs, or inject
a fake environment in tests.

## Host controls

`createControls(bridge, options?)` returns stores for `backButton`, `mainButton`,
`secondaryButton` and `dialog`. Each exposes `subscribe` / `getSnapshot` and a `mode`:

| Mode       | Meaning                                                                     |
| ---------- | --------------------------------------------------------------------------- |
| `pending`  | The bridge is not ready yet (or SSR); render nothing                        |
| `native`   | The host drives the control (Telegram buttons, back button on Telegram/MAX) |
| `fallback` | No native control; render your own component from the snapshot              |

```ts
import { createBridge, createControls } from '@unibridge/core'

const bridge = createBridge()
const controls = createControls(bridge)
void bridge.connect()

// LIFO ownership: the latest acquire wins, release restores the previous one.
const handle = controls.mainButton.acquire({ text: 'Pay', onClick: pay })
handle.update({ text: 'Pay', loading: true, onClick: pay })
handle.release()

await controls.dialog.confirm('Delete?') // native dialog, or the FIFO fallback queue
```

Options: `{ eagerFallback?: boolean; fallbackOnError?: boolean }`. A fallback dialog needs a
mounted renderer; otherwise it rejects with `unsupported_feature` (it never calls
`window.alert`). Design: [docs/architecture/fallback-providers.md](../../docs/architecture/fallback-providers.md).

## Single-platform builds

```ts
import { unibridge } from '@unibridge/core/vite'

export default { plugins: [unibridge({ platforms: ['vk'] })] }
```

Resolution order: plugin option, `UNIBRIDGE_PLATFORMS`, Vite `--mode` (when it is a platform
id), then all platforms. The library itself is built without the flags so consumers decide.

### Installable PWA (app-owned)

unibridge treats standalone PWA as platform `browser` (fallbacks + CSS safe-area). For
manifest / service worker / offline, add [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/)
in **your** Vite config beside `unibridge()` — not inside this package. See
[fallback-providers §9](../../docs/architecture/fallback-providers.md#9-standalone-pwa-with-vite-pwa).

## Adding a platform

```ts
import { createBridge, definePlatform, getBuiltinPlatforms } from '@unibridge/core'

const mine = definePlatform({
  id: 'mine',
  detect: (env) => env.search.has('my_app'),
  load: () => import('./my.adapter').then((m) => m.myAdapter),
})

createBridge({ platforms: [...getBuiltinPlatforms(), mine] })
```

Extend `FeatureMap` through `declare module '@unibridge/core'` for new features.

## Errors

`UnibridgeError.code`: `platform_not_detected`, `platform_unavailable`, `sdk_load_failed`,
`not_connected`, `unsupported_feature`, `user_declined`, `request_failed`, `invalid_argument`.
Platform failures keep the original error in `cause`.

## Dependencies

Runtime: `@vkontakte/vk-bridge` (imported only by the VK adapter chunk). Optional peer: `vite ^8`
for the plugin.

See also [ARCHITECTURE.md](../../ARCHITECTURE.md) and [docs/platforms/mapping.md](../../docs/platforms/mapping.md).
