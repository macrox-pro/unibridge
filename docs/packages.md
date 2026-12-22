# Packages

Install what your app needs from npm:

```sh
yarn add @unibridge/core @unibridge/react
# or: yarn add @unibridge/core @unibridge/vue
# backend verify: yarn add @unibridge/signed-payload
```

| Package                                                                                | Purpose                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core)                     | Framework-free bridge: detection, adapters, features, host controls, Vite plugin                                                                                                                                  |
| [`@unibridge/react`](https://www.npmjs.com/package/@unibridge/react)                   | `UnibridgeProvider`, hooks, and `<ControlSlot>` over the core state                                                                                                                                               |
| [`@unibridge/vue`](https://www.npmjs.com/package/@unibridge/vue)                       | `createUnibridge` plugin, provider, composables, and `<ControlSlot>`                                                                                                                                              |
| [`@unibridge/signed-payload`](https://www.npmjs.com/package/@unibridge/signed-payload) | Node-only `verifySignedPayload` for backend launch verification                                                                                                                                                   |
| Playground                                                                             | Manual verification console ([published playground](https://macrox-pro.github.io/unibridge/playground/); browser host switcher; [Telegram check bot](https://t.me/unibridge_playground_bot) opens it for a check) |

Source lives in the [GitHub repository](https://github.com/macrox-pro/unibridge).

## Vite plugin

A new app adds the plugin in `vite.config.ts`. Getting-started copy of this config:
[Quick start](./index.md#quick-start).

`unibridge()` keeps every mini-app adapter. Pass `platforms` when the bundle should keep
only some hosts.

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { unibridge } from '@unibridge/core/vite'

export default defineConfig({
  plugins: [unibridge()],
})
```

## Single-platform builds

Ship one mini-app host per bundle when you want the other host adapters left out. Add the
Vite plugin as above, then pick the platform in one of three ways. The first match wins:

1. Plugin option `platforms`
2. Environment variable `UNIBRIDGE_PLATFORMS` (comma-separated ids)
3. Vite `--mode` when the mode is `telegram`, `vk`, or `max`

If none of those select a subset, the build keeps every mini-app adapter.

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { unibridge } from '@unibridge/core/vite'

export default defineConfig({
  plugins: [unibridge({ platforms: ['telegram'] })],
})
```

The same result without a plugin option:

```sh
UNIBRIDGE_PLATFORMS=telegram vite build
vite build --mode telegram
```

Use `vk` or `max` the same way. A `vk` build includes OK, because OK uses the VK adapter
(`launch.platform` stays `vk`).

A Telegram-only build drops the VK and MAX adapters. That bundle will not detect a VK or MAX
launch.

The Vite flags cover mini-app adapters only. The browser adapter stays in the bundle either
way. With the default `fallback: true`, a page opened outside a mini-app connects as
`browser`. Pass `fallback: false` when you create the bridge to reject that case instead
(`platform_not_detected`). That option changes runtime detection; it does not remove the
browser adapter from the build.

```ts
import { createBridge } from '@unibridge/core'

const bridge = createBridge({ fallback: false })
```

With React or Vue, pass the same object as the provider `options` prop
(`options` in React, `:options` in Vue).

Compile-time flags and the drop of unused adapter chunks: [How it works](./how-it-works.md#single-platform-builds).

## Installable PWA

For an installable PWA of the same app, add [`VitePWA`](https://vite-pwa-org.netlify.app/) in
that Vite config (do not put it inside `@unibridge/*`). Recipe:
[Standalone PWA with Vite PWA](./architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).
