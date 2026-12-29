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
  `phone`, `dialog`, `qr`, `share`, `location`, `safeArea`, `viewport`.
  `viewport` exposes synchronous `get()` / `subscribe()` snapshots of the visible app area in
  CSS pixels (`{ width, height } | undefined`; a valid complete pair is required, never
  fabricated zeros). Each axis resolves override → host → browser fallback (`visualViewport`
  else `innerWidth` / `innerHeight`); host facts are Telegram `viewportHeight` +
  `viewportChanged`, MAX's async string snapshot (no live-resize claim), and VK web config
  events. See [Features](../../docs/api/features.md#viewport).
- `createControls(bridge)`: headless host-control stores with app-owned fallbacks.
- Safe-area, theme, and viewport helpers: `resolveSafeArea`, `syncSafeAreaCss`, `syncThemeCss`,
  `resolveViewport`, `readBrowserViewport`.
- `@unibridge/core/vite`: Vite plugin for single-platform bundles.
- `UnibridgeError` with stable `code` values and `isUnibridgeError`.

**API reference:** [docs/api.md](../../docs/api.md) — overview; [docs/api/core.md](../../docs/api/core.md)
and [docs/api/features.md](../../docs/api/features.md) hold options, methods, feature
signatures, helpers, and error codes. `docs-coverage.test.ts` checks that every core value
export and selected signatures appear in those pages. Published at `/api` on
[the docs site](https://macrox-pro.github.io/unibridge/).

## Lifecycle

```ts
import { createBridge, isUnibridgeError } from '@unibridge/core'

const bridge = createBridge()
const launch = await bridge.connect() // idle -> connecting -> ready | error

launch.platform // 'telegram' | 'vk' | 'max' | 'browser'
const haptics = bridge.feature('haptics') // undefined when unsupported
haptics?.impact('medium')

bridge.dispose() // aborts an in-flight connect, notifies subscribers; connect() can start again
```

`connect()` shares one in-flight attempt and retries after a failure. `dispose()` drops the
session, aborts an in-flight `connect()` (its promise rejects `not_connected`, a session arriving
late is disposed), notifies subscribers with the `idle` snapshot, and keeps subscriptions.

Missing-feature behaviour: `feature` → `undefined`, `supports` → `false` (including before
`connect()`), `require` → throws `unsupported_feature`. Before `connect()`, `launch`,
`require()`, `native()`, and `nativeOf()` throw `not_connected`.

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
[Standalone PWA with Vite PWA](../../docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).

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

## Dependencies

Runtime: `@vkontakte/vk-bridge` (imported only by the VK adapter chunk; ADR 0008). Optional peer:
`vite ^8` for the plugin.

See also [ARCHITECTURE.md](../../ARCHITECTURE.md), [docs/api/core.md](../../docs/api/core.md), and
[docs/platforms/mapping.md](../../docs/platforms/mapping.md).
