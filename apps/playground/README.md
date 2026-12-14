# @unibridge/playground

Private demo app and manual verification console for unibridge. It shows the session,
every `FeatureMap` capability (`yes` / `no` per host), action buttons for each feature, host
controls with fallbacks, and a result log. **Collect report** writes one JSON on the device
(clipboard and a download): session snapshot, safe API probes (`probed`), and `needs-human`
rows. Nothing is uploaded.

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
Full tunnel notes and checklist: [manual-verification.md](../../docs/platforms/manual-verification.md)
(section **HTTPS tunnel with Tuna**). Disabled buttons mean the feature is unsupported on
that host.

Opening the same URL in a normal browser exercises platform `browser` (fallback controls + CSS
safe-area). The playground itself does **not** ship `vite-plugin-pwa`; for installable consumer
apps see [fallback-providers §9](../../docs/architecture/fallback-providers.md#9-standalone-pwa-with-vite-pwa)
and the [browser / PWA checklist](../../docs/platforms/manual-verification.md#browser--standalone-pwa).

## Build variants

| Script           | Output           | Contains                |
| ---------------- | ---------------- | ----------------------- |
| `build:all`      | `dist/all`       | Telegram, MAX and VK/OK |
| `build:telegram` | `dist/telegram`  | Telegram only           |
| `build:vk`       | `dist/vk`        | VK/OK only              |
| `build:max`      | `dist/max`       | MAX only                |
| `build`          | all of the above |                         |

`yarn check:bundles` (run from the repository root after `yarn build:apps`) fails if a variant
contains another platform's code or lacks its own.
