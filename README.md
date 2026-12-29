# unibridge

One typed bridge API for mini-apps on **Telegram**, **VK** (including **OK**) and **MAX**,
extensible to more platforms.

- **Capability-based.** A feature the host lacks is `undefined`, never a silent no-op.
- **Pay only for what you ship.** Adapters load through dynamic `import()`; a single-platform
  Vite build drops the other platforms from the bundle.
- **Escape hatch.** `bridge.native()` / `bridge.nativeOf(id)` return the raw SDK.
- **Headless host controls.** Back/main/secondary buttons and dialogs with a native driver on
  hosts that have one and an app-owned fallback everywhere else (**standalone browser / PWA**
  included). No UI kit.
- **PWA as a runtime target.** Platform `browser` + control fallbacks + CSS `env(safe-area-inset-*)`.
  Installability (manifest / service worker) stays in **your** app — use
  [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) next to `unibridge()` (see
  [Standalone PWA with Vite PWA](docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa)).
- **Explicit trust boundary.** The raw signed launch payload is exposed for backend verification.

> Status: v0. Packages `@unibridge/core`, `@unibridge/react`, `@unibridge/vue`, and
> `@unibridge/signed-payload` publish from git tags `vX.Y.Z` to the
> [unibridge](https://www.npmjs.com/org/unibridge) npm org (see [docs/release.md](docs/release.md)).
> Docs + playground publish to GitHub Pages:
> [https://macrox-pro.github.io/unibridge/](https://macrox-pro.github.io/unibridge/)
> (playground at [`/playground/`](https://macrox-pro.github.io/unibridge/playground/)).
> Live mini-app iteration against a local Vite server still uses a local HTTPS tunnel
> ([Tuna](https://tuna.am)) — Pages is the published surface, not a replacement for tunnels.

## Packages

| Package                                                | Purpose                                                                          |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| [`@unibridge/core`](packages/core)                     | Framework-free bridge: detection, adapters, features, host controls, Vite plugin |
| [`@unibridge/react`](packages/react)                   | `UnibridgeProvider`, hooks, and `<ControlSlot>` over the core state              |
| [`@unibridge/vue`](packages/vue)                       | `createUnibridge` plugin, provider, composables, and `<ControlSlot>`             |
| [`@unibridge/signed-payload`](packages/signed-payload) | Node-only `verifySignedPayload` for backend launch verification                  |
| [`apps/playground`](apps/playground)                   | Manual verification console; builds the per-platform variants used by CI checks  |

## Quick start

```tsx
import { UnibridgeProvider, useBridgeState, useFeature } from '@unibridge/react'
import { createRoot } from 'react-dom/client'

function App() {
  const { status, platform, launch } = useBridgeState()
  const haptics = useFeature('haptics') // undefined when the host has no haptics

  return (
    <button disabled={!haptics} onClick={() => haptics?.impact('medium')}>
      {status} on {platform} as {launch?.user?.firstName ?? 'anonymous'}
    </button>
  )
}

createRoot(document.getElementById('root')!).render(
  <UnibridgeProvider>
    <App />
  </UnibridgeProvider>,
)
```

Without React:

```ts
import { createBridge } from '@unibridge/core'

const bridge = createBridge()
const launch = await bridge.connect()
bridge.feature('haptics')?.impact('light')
```

## Supported features

`lifecycle`, `links`, `haptics`, `backButton`, `closingConfirmation`, `theme`, `storage`,
`cloudStorage`, `secureStorage`, `phone`, `dialog`, `qr`, `share`, `location`, `safeArea`,
`viewport` (the visible app area as CSS-pixel `{ width, height }`, or `undefined` until a
valid pair exists — see [Viewport](docs/api/features.md#viewport)). Which host provides which
feature (and from which client version) is listed in
[docs/platforms/mapping.md](docs/platforms/mapping.md).

## Single-platform builds

```ts
// vite.config.ts
import { unibridge } from '@unibridge/core/vite'

export default { plugins: [unibridge({ platforms: ['telegram'] })] }
```

The platform set resolves from the plugin option, then `UNIBRIDGE_PLATFORMS` (comma separated),
then the Vite `--mode` when it is a platform id, then all platforms.

For an **installable PWA** of the same app, add [`VitePWA`](https://vite-pwa-org.netlify.app/) in
that Vite config (do not put it inside `@unibridge/*`). Recipe:
[Standalone PWA with Vite PWA](docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).

## Development

Requires Node `>=22.12` and Yarn 4 through Corepack (`nodeLinker: node-modules`).

```sh
yarn install
yarn test                                   # Vitest against sources
yarn format && yarn verify                  # the done-gate: lint, format, build, typecheck, test, bundles, e2e
yarn workspace @unibridge/playground dev    # local http://localhost:5173
yarn docs:dev                               # VitePress docs locally
yarn pages:build                            # docs + playground → site/ (GitHub Pages artifact)
```

Mini-app hosts need **HTTPS**. For **local** iteration, expose the playground with
[Tuna](https://tuna.am) (`tuna http 5173`) — see
[manual-verification.md](docs/platforms/manual-verification.md#https-tunnel-with-tuna)
and [apps/playground/README.md](apps/playground/README.md). The published demo lives on
[GitHub Pages](https://macrox-pro.github.io/unibridge/playground/).

If Corepack fails with a permission error, prefix commands with
`COREPACK_HOME=/tmp/corepack COREPACK_ENABLE_DOWNLOAD_PROMPT=0`.

## Documentation

Published site: [https://macrox-pro.github.io/unibridge/](https://macrox-pro.github.io/unibridge/).

- [CONCEPTION.md](CONCEPTION.md): what the product is and why.
- [ARCHITECTURE.md](ARCHITECTURE.md): module map, runtime flow, build variants.
- [docs/api.md](docs/api.md): API overview. Detail lives on [core](docs/api/core.md), [features](docs/api/features.md), [React](docs/api/react.md), [Vue](docs/api/vue.md), and [signed-payload](docs/api/signed-payload.md).
- [docs/platforms/mapping.md](docs/platforms/mapping.md): per-platform capability matrix and API mapping.
- [docs/architecture/fallback-providers.md](docs/architecture/fallback-providers.md): host controls, fallbacks, and [Vite PWA](docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).
- [docs/platforms/signed-payload.md](docs/platforms/signed-payload.md): backend verification recipes.
- [docs/platforms/manual-verification.md](docs/platforms/manual-verification.md): real clients + [Tuna](docs/platforms/manual-verification.md#https-tunnel-with-tuna) + [browser/PWA](docs/platforms/manual-verification.md#browser-and-standalone-pwa).
- [docs/decisions/](docs/decisions): architecture decision records.
- [docs/plans/ROADMAP.md](docs/plans/ROADMAP.md): ordered backlog.
- [docs/release.md](docs/release.md): npm publish from git tags + GitHub Pages enablement.
- [AGENTS.md](AGENTS.md): rules for AI agents working in this repository.

## License

MIT. Full text: [LICENSE](LICENSE).
