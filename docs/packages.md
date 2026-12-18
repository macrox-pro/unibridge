# Packages

Install what your app needs from npm:

```sh
yarn add @unibridge/core @unibridge/react
# or: yarn add @unibridge/core @unibridge/vue
# backend verify: yarn add @unibridge/signed-payload
```

| Package                                                                                | Purpose                                                                                                  |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core)                     | Framework-free bridge: detection, adapters, features, host controls, Vite plugin                         |
| [`@unibridge/react`](https://www.npmjs.com/package/@unibridge/react)                   | `UnibridgeProvider`, hooks, and `<ControlSlot>` over the core state                                      |
| [`@unibridge/vue`](https://www.npmjs.com/package/@unibridge/vue)                       | `createUnibridge` plugin, provider, composables, and `<ControlSlot>`                                     |
| [`@unibridge/signed-payload`](https://www.npmjs.com/package/@unibridge/signed-payload) | Node-only `verifySignedPayload` for backend launch verification                                          |
| Playground                                                                             | Manual verification console ([published playground](https://macrox-pro.github.io/unibridge/playground/)) |

Source lives in the [GitHub repository](https://github.com/macrox-pro/unibridge).

## Single-platform builds

```ts
// vite.config.ts
import { unibridge } from '@unibridge/core/vite'

export default { plugins: [unibridge({ platforms: ['telegram'] })] }
```

The platform set resolves from the plugin option, then `UNIBRIDGE_PLATFORMS` (comma separated),
then the Vite `--mode` when it is a platform id, then all platforms.

## Installable PWA

For an installable PWA of the same app, add [`VitePWA`](https://vite-pwa-org.netlify.app/) in
that Vite config (do not put it inside `@unibridge/*`). Recipe:
[Host chrome & fallbacks §9](/architecture/fallback-providers#9-standalone-pwa-with-vite-pwa).
