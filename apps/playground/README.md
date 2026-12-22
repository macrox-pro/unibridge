# @unibridge/playground

Private demo app and manual verification console for unibridge. It shows the session,
every `FeatureMap` capability (`yes` / `no` per host), action buttons for each feature, host
controls with fallbacks, and a result log. Until the bridge is ready, the page shows a
connecting spinner; a connection error shows the error code and message instead.
**Collect report** writes one JSON on the device
(clipboard via Collect / Refresh / Copy report, with a host dialog on success): session snapshot,
safe API probes (`probed`), and `needs-human` rows. Nothing is uploaded. On narrow viewports the
sticky bar switches to **Refresh report** + **Copy report** after the first collect. Storage
actions show the live demo-key value under each store.

UI is built with **Tailwind CSS v4.3** via `@tailwindcss/vite` (no PostCSS config), kebab-case
modules under `src/components/` / `src/hooks/` / `src/lib/report/`, and class merging via
[`cn`](https://www.npmjs.com/package/cn) (`import { cn } from 'cn'`). Production builds include a
**Vite PWA** manifest and service worker (`vite-plugin-pwa`, `registerType: 'autoUpdate'`); the SW
is **off** in `vite dev` so `?mock=` and Playwright stay stable.

## Published demo

GitHub Pages hosts the `all` variant at
[https://macrox-pro.github.io/unibridge/playground/](https://macrox-pro.github.io/unibridge/playground/)
(docs site root: [https://macrox-pro.github.io/unibridge/](https://macrox-pro.github.io/unibridge/)).
That URL is the **published** console. For live mini-app checks against a **local** Vite
server, keep using a tunnel ([Tuna](https://tuna.am) below) — Pages does not replace tunnels.

## Run

```sh
yarn workspace @unibridge/playground dev
```

Local Vite alone is `http://localhost:5173` — mini-app hosts need **HTTPS**. Expose the
dev server with [Tuna](https://tuna.am):

```sh
# once: brew install yuccastream/tap/tuna   # or see tuna.am install docs
tuna login
tuna http 5173
# stable free subdomain (replace with yours from the dashboard):
# tuna http 5173 --subdomain=brave-otter-4821
```

Paste the printed `https://…` URL into Telegram / VK / OK / MAX as the mini-app entry.
The playground Vite config sets `server.allowedHosts` / `preview.allowedHosts` to `true` so
tunnel Host headers are accepted. Full tunnel notes and checklist:
[manual-verification.md](../../docs/platforms/manual-verification.md) (section **HTTPS tunnel
with Tuna**). Disabled buttons mean the feature is unsupported on that host.

Opening the same URL in a normal browser exercises platform `browser` (fallback controls + CSS
safe-area). The host switcher, or `?mock=telegram|vk|ok|max|browser|fail`, previews another
host. Unknown `?mock=` values warn and fall through. Preview never activates inside a real
Telegram, VK, OK, or MAX WebView. After `yarn build:apps`, production `dist/*` variants are
installable as a standalone PWA (manifest + Workbox SW). Architecture notes:
[Standalone PWA with Vite PWA](../../docs/architecture/fallback-providers.md#standalone-pwa-with-vite-pwa)
and the [browser / PWA checklist](../../docs/platforms/manual-verification.md#browser-and-standalone-pwa).

## Build variants

| Script           | Output                                          | Contains                                                |
| ---------------- | ----------------------------------------------- | ------------------------------------------------------- |
| `build:all`      | `dist/all`                                      | Telegram, MAX and VK/OK                                 |
| `build:telegram` | `dist/telegram`                                 | Telegram only                                           |
| `build:vk`       | `dist/vk`                                       | VK/OK only                                              |
| `build:max`      | `dist/max`                                      | MAX only                                                |
| `build:pages`    | `site/playground` (via root `yarn pages:build`) | `all` variant with Vite `base` `/unibridge/playground/` |
| `build`          | all of the above (CI variants)                  |                                                         |

`yarn check:bundles` (run from the repository root after `yarn build:apps`) fails if a variant
contains another platform's code, lacks its own, or is missing the host-preview mock. Root
`yarn pages:build` builds VitePress docs into `site/` and then this Pages playground under
`site/playground/`.
