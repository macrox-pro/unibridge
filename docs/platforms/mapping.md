# Platform mapping

Sources: Telegram Bot API Web Apps docs (core.telegram.org/bots/webapps), MAX Bridge docs
(dev.max.ru/docs/webapps/bridge) and SDK source (st.max.ru/js/max-web-app.js), VK Bridge
docs (dev.vk.ru/ru/mini-apps/bridge) and `@vkontakte/vk-bridge` 3.1 typings. Re-verify
against these before relying on a row; mark changes here with a date.

## Runtime access

| Platform | SDK                                                       | How the adapter gets it                                                          |
| -------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Telegram | `window.Telegram.WebApp`                                  | Existing global, else lazily loads `https://telegram.org/js/telegram-web-app.js` |
| MAX      | `window.WebApp`                                           | Existing global, else lazily loads `https://st.max.ru/js/max-web-app.js`         |
| VK, OK   | `@vkontakte/vk-bridge` (`bridge.send/subscribe/supports`) | Bundled dependency, imported only by the VK/OK adapter chunk                     |

SDK URLs can be overridden or disabled (`sdkUrls: { telegram: false }` when the page already
includes the script).

## Universal feature matrix

`yes` = provided. `-` = absent (`bridge.feature()` returns `undefined`).

| Feature                      | Telegram                                                                        | MAX                                          | VK                                                       | OK                             | browser                        |
| ---------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------- | ------------------------------ | ------------------------------ |
| lifecycle (`ready`, `close`) | yes                                                                             | yes                                          | yes (`VKWebAppInit` sent on connect; `ready` is a no-op) | yes (same)                     | yes (`close` = `window.close`) |
| links (`openLink`)           | `openLink`                                                                      | `openLink`                                   | `window.open`                                            | `window.open`                  | `window.open`                  |
| haptics                      | version >= 6.1                                                                  | mobile clients only                          | when host supports Taptic methods                        | iOS only                       | -                              |
| backButton                   | version >= 6.1                                                                  | yes                                          | -                                                        | -                              | -                              |
| closingConfirmation          | version >= 6.2                                                                  | yes                                          | -                                                        | -                              | -                              |
| theme                        | `colorScheme` + `themeChanged`                                                  | system `prefers-color-scheme` (no SDK API)   | `VKWebAppUpdateConfig.appearance`                        | system scheme (no `GetConfig`) | system scheme                  |
| storage                      | `DeviceStorage`, version >= 9.0, scope `device`                                 | `DeviceStorage`, mobile only, scope `device` | `VKWebAppStorage*`, scope `account`                      | -                              | `localStorage`, scope `device` |
| phone                        | `requestContact`, version >= 6.9; number goes to the bot, result has no `phone` | `requestContact`; `phone` plus proof fields  | `VKWebAppGetPhoneNumber`; `phone` plus `sign`            | -                              | -                              |

## Launch data

| Field         | Telegram                                                             | MAX                                             | VK / OK                                                                        |
| ------------- | -------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| user          | `initDataUnsafe.user`                                                | `initDataUnsafe.user`                           | `vk_user_id` from launch params, names via `VKWebAppGetUserInfo` (best effort) |
| startParam    | `start_param`                                                        | `start_param`                                   | URL hash                                                                       |
| locale        | `user.language_code`                                                 | `user.language_code`                            | `vk_language`                                                                  |
| os            | `platform` (`ios`, `android*`, `tdesktop`/`macos` = desktop, `web*`) | `platform` (`ios`, `android`, `desktop`, `web`) | `vk_platform` substring (`android`, `iphone`/`ipad`, `desktop`, `web`)         |
| signedPayload | `telegram-init-data`: raw `initData`                                 | `max-init-data`: raw `initData`                 | `vk-launch-params`: raw query string including `sign`                          |

Always verify `signedPayload` on a backend with the platform secret before trusting any user field.

## Error mapping

`UnibridgeError.code`: `platform_not_detected`, `platform_unavailable`, `sdk_load_failed`,
`not_connected`, `unsupported_feature`, `user_declined`, `request_failed`. Platform failures
keep the original error in `cause`.

## Known gaps and unverified points

- Real-client behavior is untested; only fakes and mocks are covered by automated tests.
- MAX `DeviceStorage.getItem` and `requestContact` response shapes are inferred from the SDK source.
- OK method coverage differs per method; the adapter gates haptics by `bridge.supports` and OS, other OK features are not exposed yet.
  EOF
  cat > docs/decisions/0001-yarn-node-modules.md <<'EOF'

# ADR 0001: Yarn 4 with the node-modules linker

Status: accepted

Context: Yarn 4 defaults to Plug'n'Play, which has no `node_modules/`. Tooling around Vite,
Vitest and editors is smoother with a real `node_modules/`, and the owner requires it.

Decision: Use Yarn 4 via Corepack (`packageManager` field) with `nodeLinker: node-modules`,
`enableGlobalCache: false`. Keep `npmMinimalAgeGate` (24 h) enabled as supply-chain protection.
Workspace scripts call top-level binaries through `yarn run -T`.

Consequences: Larger install than PnP. Fresh package releases may be quarantined; pin an older version.
EOF
cat > docs/decisions/0002-build-time-platform-flags.md <<'EOF'

# ADR 0002: Compile-time platform flags with lazy adapters

Status: accepted

Context: Single-platform bundles must not contain other platforms' code, while all-in-one
stays the default.

Decision: A Vite plugin defines `__UNIBRIDGE_<ID>__` booleans. `getBuiltinPlatforms()` guards
each platform with `typeof flag === 'undefined' || flag`. Adapters are reached only through
dynamic `import()` in the platform definition, so dead-code elimination removes the chunk.
An undefined flag means enabled.

Alternatives rejected: separate entry points per platform (breaks the shared default and
multiplies the API surface); runtime-only lazy loading (still ships the chunks).

Consequences: Verified by `yarn check:bundles`. VK and OK share one adapter chunk.
EOF
cat > docs/decisions/0003-declarations-via-tsc.md <<'EOF'

# ADR 0003: Declarations emitted by tsc

Status: accepted

Context: TypeScript 7 (native compiler) is current and compatible with Vite 8. `vite-plugin-dts`
does not support it.

Decision: Vite builds JS in library mode; `tsc --emitDeclarationOnly -p tsconfig.build.json` writes
`dist/types`. Package `exports` map `types` to `dist/types/*` .

Consequences: Dependents typecheck against built output, so builds run before typechecks (`yarn verify`).
EOF
cat > docs/decisions/0004-capability-based-api.md <<'EOF'

# ADR 0004: Capability-based API instead of a lowest common denominator

Status: accepted

Context: Platforms differ widely (VK has no back button; Telegram delivers phone numbers to the bot only).

Decision: Expose a `FeatureMap`. A missing capability is `undefined`; `require()` throws
`unsupported_feature`. Platform-only APIs stay behind `bridge.native()`. Applications can extend
`FeatureMap` through module augmentation.

Consequences: Callers handle absence explicitly. The universal surface grows only with concepts present on at least two platforms.
EOF
export COREPACK_HOME=/tmp/corepack COREPACK_ENABLE_DOWNLOAD_PROMPT=0; yarn verify >/tmp/v2.log 2>&1; echo verify=$?; git status --short | head -30
