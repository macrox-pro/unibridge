# @unibridge/playground

Private demo app and manual verification console for unibridge. It shows the session,
every `FeatureMap` capability (`yes` / `no` per host), action buttons for each feature, host
controls with fallbacks, and a result log.

## Run

```sh
yarn workspace @unibridge/playground dev
```

Open the served HTTPS URL from Telegram, VK, OK or MAX. Disabled buttons mean the feature is
unsupported on that host. The checklist to record results is in
[docs/platforms/manual-verification.md](../../docs/platforms/manual-verification.md).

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
