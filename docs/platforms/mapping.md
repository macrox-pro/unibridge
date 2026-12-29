# Platform mapping

Sources: [Telegram Bot API Web Apps](https://core.telegram.org/bots/webapps),
[MAX Bridge](https://dev.max.ru/docs/webapps/bridge) and the
[MAX SDK script](https://st.max.ru/js/max-web-app.js),
[VK Bridge](https://dev.vk.ru/ru/mini-apps/bridge) and
[`@vkontakte/vk-bridge` 3.1](https://www.npmjs.com/package/@vkontakte/vk-bridge)
([GitHub](https://github.com/VKCOM/vk-bridge)). Re-verify against these before relying on a
row; mark changes here with a date. The live VK docs page is a client-rendered shell; method
names were also checked against the lockfile package typings.

Per-method inventory: [methods.md](methods.md), [telegram.md](telegram.md), [max.md](max.md),
[vk.md](vk.md). OK uses the VK bridge; see the VK column.

## Runtime access

| Platform | SDK                                                       | How the adapter gets it                                                          |
| -------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Telegram | `window.Telegram.WebApp`                                  | Existing global, else lazily loads `https://telegram.org/js/telegram-web-app.js` |
| MAX      | `window.WebApp`                                           | Existing global, else lazily loads `https://st.max.ru/js/max-web-app.js`         |
| VK       | `@vkontakte/vk-bridge` (`bridge.send/subscribe/supports`) | Bundled dependency, imported only by the VK adapter chunk. OK is the same bridge |

SDK URLs can be overridden or disabled (`sdkUrls: { telegram: false }` when the page already
includes the script).

## Universal feature matrix

`yes` = provided. `-` = absent (`bridge.feature()` returns `undefined`).

| Feature                      | Telegram                                                                                                                                    | MAX                                                                                                   | VK                                                                                                                                     | browser                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| lifecycle (`ready`, `close`) | yes                                                                                                                                         | yes                                                                                                   | yes (`VKWebAppInit` on connect; `ready` is a no-op), including an OK host                                                              | yes (`close` = `window.close`)                                         |
| links (`openLink`)           | `openLink`; option `telegram.tryInstantView` (Bot API >= 6.4)                                                                               | `openLink`                                                                                            | `window.open`                                                                                                                          | `window.open`                                                          |
| haptics                      | version >= 6.1                                                                                                                              | mobile only; option `max.disableVibrationFallback`                                                    | when host supports Taptic; `rigid`→`heavy`, `soft`→`light`. On an OK host, iOS only                                                    | -                                                                      |
| backButton                   | version >= 6.1                                                                                                                              | yes                                                                                                   | -                                                                                                                                      | -                                                                      |
| mainButton (controls driver) | `MainButton` via `createControls` (not a FeatureMap entry)                                                                                  | - (fallback)                                                                                          | - (fallback)                                                                                                                           | - (fallback)                                                           |
| secondaryButton (controls)   | `SecondaryButton` via `createControls` when Bot API >= 7.10                                                                                 | - (fallback)                                                                                          | - (fallback)                                                                                                                           | - (fallback)                                                           |
| closingConfirmation          | version >= 6.2                                                                                                                              | yes                                                                                                   | -                                                                                                                                      | -                                                                      |
| theme                        | `colorScheme` + `themeChanged`; `colors()` from `themeParams`                                                                               | system `prefers-color-scheme`; `colors()` absent                                                      | `VKWebAppUpdateConfig.appearance`; `colors()` absent. OK uses system scheme                                                            | system scheme; `colors()` absent                                       |
| storage                      | `DeviceStorage`, version >= 9.0, limit 5 MB                                                                                                 | `DeviceStorage`, mobile only                                                                          | -                                                                                                                                      | `localStorage`                                                         |
| cloudStorage                 | `CloudStorage`, version >= 6.9; empty value = absent                                                                                        | -                                                                                                     | `VKWebAppStorageGet/Set`, empty value = absent. Absent on an OK host                                                                   | -                                                                      |
| secureStorage                | `SecureStorage`, version >= 9.0, max 10 keys                                                                                                | `SecureStorage`, mobile only, max 10 keys                                                             | -                                                                                                                                      | -                                                                      |
| phone                        | `requestContact`, version >= 6.9; number goes to the bot                                                                                    | `requestContact`; `phone` plus proof fields                                                           | `VKWebAppGetPhoneNumber`; `phone` plus `sign`. Absent on an OK host                                                                    | -                                                                      |
| dialog                       | version >= 6.2 (`showAlert` / `showConfirm` / `showPopup`). Telegram-only `FeatureMap` entry; other hosts use the `createControls` fallback | -                                                                                                     | -                                                                                                                                      | -                                                                      |
| qr                           | version >= 6.4 (`showScanQrPopup`); closure event from 7.7                                                                                  | `openCodeReader`; option `max.fileSelect`                                                             | when host supports `VKWebAppOpenCodeReader` (VK and OK hosts)                                                                          | -                                                                      |
| share                        | - (`shareMessage` / `shareToStory` are different APIs)                                                                                      | `shareContent` on mobile only                                                                         | `VKWebAppShare` (VK and OK hosts); option `vk.userId`                                                                                  | -                                                                      |
| location                     | `LocationManager`, version >= 8.0                                                                                                           | -                                                                                                     | `VKWebAppGetGeodata`. Absent on an OK host                                                                                             | `navigator.geolocation` when present                                   |
| safeArea                     | `safeAreaInset` + `contentSafeAreaInset`, version >= 8.0                                                                                    | - (CSS `env()` via resolver)                                                                          | `VKWebAppUpdateConfig.insets` / `VKWebAppUpdateInsets` on iOS (VK and OK hosts)                                                        | - (CSS `env()` via resolver)                                           |
| viewport                     | yes: `viewportHeight` → height + `viewportChanged`; browser fallback width; runtime-validated (no documented minimum version)               | yes: one async `getViewportSize()` string snapshot; undefined until valid; no documented resize event | yes (web configs): `VKWebAppGetConfig` + `VKWebAppUpdateConfig` `viewport_width/height`; browser fallback for missing axes (native/OK) | yes: `visualViewport` else `innerWidth`/`innerHeight`; resize observed |

## Launch data

| Field         | Telegram                                                             | MAX                                             | VK (including an OK host)                                                      |
| ------------- | -------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| user          | `initDataUnsafe.user`                                                | `initDataUnsafe.user`                           | `vk_user_id` from launch params, names via `VKWebAppGetUserInfo` (best effort) |
| startParam    | `start_param`, else hash `tgWebAppStartParam`                        | `start_param`                                   | URL hash                                                                       |
| locale        | `user.language_code`                                                 | `user.language_code`                            | `vk_language`                                                                  |
| os            | `platform` (`ios`, `android*`, `tdesktop`/`macos` = desktop, `web*`) | `platform` (`ios`, `android`, `desktop`, `web`) | `vk_platform` substring (`android`, `iphone`/`ipad`, `desktop`, `web`)         |
| signedPayload | `telegram-init-data`: raw `initData`                                 | `max-init-data`: raw `initData`                 | `vk-launch-params`: raw query string including `sign`                          |
| extras        | `telegram.chatType`, `telegram.chatInstance`                         | `max.chatType`, `max.chatInstance`              | `vk.client` (`vk` or `ok`), `ref`, `appId`, `platform`                         |

Always verify `signedPayload` on a backend with the platform secret before trusting any user
field. Recipe: [signed-payload.md](signed-payload.md).

## Error mapping

`UnibridgeError.code`: `platform_not_detected`, `platform_unavailable`, `sdk_load_failed`,
`not_connected`, `unsupported_feature`, `user_declined`, `request_failed`, `invalid_argument`.
Platform failures keep the original error in `cause`.

## Known gaps and unverified points

Human checklist and how to record Pass/Fail:
[manual-verification.md](manual-verification.md).

- Real-client behavior is untested; only fakes and mocks are covered by automated tests.
- Live `share` behavior is untested on real MAX/VK/OK clients.
- Live `location` behavior is untested on real Telegram/VK/browser clients.
- Live `safeArea` behavior is untested on real Telegram 8+ and VK iOS clients.
- The Telegram `themeChanged` release on `dispose()` (added 2026-12-20) is untested in a real client.
- MAX `DeviceStorage.getItem` and `requestContact` response shapes are inferred from the SDK source.
- Viewport (added 2026-12-29) is covered by unit tests, SSR tests and deterministic mocks only; real-client timing and values remain untested in Telegram, VK, OK, MAX and browser/PWA (see [manual-verification.md](manual-verification.md)). MAX has no documented viewport resize event, so no live-update behavior is claimed.
- Keyboard visibility has no universal feature: `safeArea` is layout-only, `viewport` is size-only, and Telegram `hideKeyboard()` is a command. Fullscreen is Telegram-only and stays on `nativeOf` (ADR 0009).
- VK cloud-storage key/value limits are not declared in `limits` (2026-12-20: dev.vk.com storage
  docs were unreachable). Add `maxKeyLength` / `maxValueSize` with a dated source.
- An OK host is `platform === 'vk'` with `launch.extras.vk.client === 'ok'`. It has no cloud storage or phone, uses the system color scheme, and exposes haptics on iOS only.
