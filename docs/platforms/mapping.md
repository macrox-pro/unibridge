# Platform mapping

Sources: Telegram Bot API Web Apps docs (core.telegram.org/bots/webapps), MAX Bridge docs
(dev.max.ru/docs/webapps/bridge) and SDK source (st.max.ru/js/max-web-app.js), VK Bridge
docs (dev.vk.ru/ru/mini-apps/bridge) and `@vkontakte/vk-bridge` 3.1 typings. Re-verify
against these before relying on a row; mark changes here with a date.

Per-method inventory: [methods.md](methods.md), [telegram.md](telegram.md), [max.md](max.md),
[vk.md](vk.md), [ok.md](ok.md).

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

| Feature                      | Telegram                                                      | MAX                                                | VK                                                         | OK            | browser                        |
| ---------------------------- | ------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------- | ------------- | ------------------------------ |
| lifecycle (`ready`, `close`) | yes                                                           | yes                                                | yes (`VKWebAppInit` on connect; `ready` is a no-op)        | yes (same)    | yes (`close` = `window.close`) |
| links (`openLink`)           | `openLink`; option `telegram.tryInstantView` (Bot API >= 6.4) | `openLink`                                         | `window.open`                                              | `window.open` | `window.open`                  |
| haptics                      | version >= 6.1                                                | mobile only; option `max.disableVibrationFallback` | when host supports Taptic; `rigid`→`heavy`, `soft`→`light` | iOS only      | -                              |
| backButton                   | version >= 6.1                                                | yes                                                | -                                                          | -             | -                              |
| closingConfirmation          | version >= 6.2                                                | yes                                                | -                                                          | -             | -                              |
| theme                        | `colorScheme` + `themeChanged`                                | system `prefers-color-scheme`                      | `VKWebAppUpdateConfig.appearance`                          | system scheme | system scheme                  |
| storage                      | `DeviceStorage`, version >= 9.0, limit 5 MiB                  | `DeviceStorage`, mobile only                       | -                                                          | -             | `localStorage`                 |
| cloudStorage                 | `CloudStorage`, version >= 6.9                                | -                                                  | `VKWebAppStorageGet/Set`, empty value = absent             | -             | -                              |
| secureStorage                | `SecureStorage`, version >= 9.0, max 10 keys                  | `SecureStorage`, mobile only, max 10 keys          | -                                                          | -             | -                              |
| phone                        | `requestContact`, version >= 6.9; number goes to the bot      | `requestContact`; `phone` plus proof fields        | `VKWebAppGetPhoneNumber`; `phone` plus `sign`              | -             | -                              |
| dialog                       | version >= 6.2 (`showAlert` / `showConfirm` / `showPopup`)    | -                                                  | -                                                          | -             | -                              |
| qr                           | version >= 6.4 (`showScanQrPopup`); closure event from 7.7    | `openCodeReader`; option `max.fileSelect`          | when host supports `VKWebAppOpenCodeReader`                | same as VK    | -                              |

## Launch data

| Field         | Telegram                                                             | MAX                                             | VK / OK                                                                        |
| ------------- | -------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| user          | `initDataUnsafe.user`                                                | `initDataUnsafe.user`                           | `vk_user_id` from launch params, names via `VKWebAppGetUserInfo` (best effort) |
| startParam    | `start_param`, else hash `tgWebAppStartParam`                        | `start_param`                                   | URL hash                                                                       |
| locale        | `user.language_code`                                                 | `user.language_code`                            | `vk_language`                                                                  |
| os            | `platform` (`ios`, `android*`, `tdesktop`/`macos` = desktop, `web*`) | `platform` (`ios`, `android`, `desktop`, `web`) | `vk_platform` substring (`android`, `iphone`/`ipad`, `desktop`, `web`)         |
| signedPayload | `telegram-init-data`: raw `initData`                                 | `max-init-data`: raw `initData`                 | `vk-launch-params`: raw query string including `sign`                          |
| extras        | `telegram.chatType`, `telegram.chatInstance`                         | `max.chatType`, `max.chatInstance`              | `vk`/`ok`: `ref`, `appId`, `platform`                                          |

Always verify `signedPayload` on a backend with the platform secret before trusting any user field.

## Error mapping

`UnibridgeError.code`: `platform_not_detected`, `platform_unavailable`, `sdk_load_failed`,
`not_connected`, `unsupported_feature`, `user_declined`, `request_failed`, `invalid_argument`.
Platform failures keep the original error in `cause`.

## Known gaps and unverified points

- Real-client behavior is untested; only fakes and mocks are covered by automated tests.
- MAX `DeviceStorage.getItem` and `requestContact` response shapes are inferred from the SDK source.
- OK method coverage differs per method; the adapter gates haptics and QR by `bridge.supports` and OS.
