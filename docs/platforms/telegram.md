# Telegram WebApp methods

Labels: `universal`, `nativeOf`, `not wrapped`.

## Core

- `ready` — universal — lifecycle.ready
- `close` — universal — lifecycle.close
- `openLink(url, options?)` — universal — links.openLink; option `telegram.tryInstantView` maps to `{ try_instant_view: true }` when Bot API >= 6.4
- `openTelegramLink` — nativeOf
- `sendData` — nativeOf — keyboard Mini Apps only
- `switchInlineQuery` — not wrapped — chat UX, not a bridge capability shared with VK/MAX yet

## Host controls and gestures

- `BackButton.*` — universal — backButton (Bot API >= 6.1)
- `MainButton.*` — host control driver — `createControls().mainButton` (native mode via `AdapterSession.drivers`)
- `SecondaryButton.*` — host control driver — `createControls().secondaryButton` when Bot API >= 7.10 (else fallback mode)
- `SettingsButton.*` — nativeOf
- `safeAreaInset` / `contentSafeAreaInset` (`safeAreaChanged` / `contentSafeAreaChanged`, >= 8.0) — universal — safeArea.get / subscribe
- `enableClosingConfirmation` / `disableClosingConfirmation` — universal — closingConfirmation (>= 6.2)
- `enableVerticalSwipes` / `disableVerticalSwipes` — nativeOf
- `requestFullscreen` / `exitFullscreen` / `lockOrientation` / `unlockOrientation` — nativeOf
- `setHeaderColor` / `setBackgroundColor` / `setBottomBarColor` — nativeOf
- `expand` / `isExpanded` / viewport fields — nativeOf

## Feedback and dialogs

- `HapticFeedback.impactOccurred` / `notificationOccurred` / `selectionChanged` — universal — haptics (>= 6.1)
- `showAlert` — universal — dialog.alert (>= 6.2)
- `showConfirm` — universal — dialog.confirm (>= 6.2)
- `showPopup` — universal — dialog.show (>= 6.2)
- `showScanQrPopup` / `closeScanQrPopup` — universal — qr.scan (>= 6.4); closure via `scanQrPopupClosed` from 7.7
- `readTextFromClipboard` — nativeOf

## Storage and biometrics

- `CloudStorage.*` — universal — cloudStorage (>= 6.9); key 1–128 `[A-Za-z0-9_-]`, value <= 4096 chars, max 1024 keys; missing key returns `""` → mapped to `null` (`emptyValueIsAbsent`)
- `DeviceStorage.*` — universal — storage (>= 9.0); up to 5 MiB
- `SecureStorage.setItem/getItem/removeItem/clear` — universal — secureStorage (>= 9.0); max 10 keys
- `SecureStorage.restoreItem` — nativeOf — interactive restore flow
- `BiometricManager.*` — not wrapped — biometrics scheduled later
- `LocationManager.init` / `getLocation` — universal — location.get (Bot API >= 8.0); lazy init on first get
- `LocationManager.openSettings` — nativeOf

## Monetisation and sharing

- `openInvoice` — not wrapped — payments scheduled later
- `shareToStory` / `shareMessage` — not wrapped — prepared-message / story APIs; `FeatureMap.share` (link/text) is absent on Telegram
- `downloadFile` — not wrapped — download scheduled later
- `requestContact` — universal — phone.request (>= 6.9); number is delivered to the bot, result has no `phone`
- `requestWriteAccess` / emoji status helpers — nativeOf
- `HomeScreen.*` — nativeOf

## Events and data

- `onEvent` / `offEvent` — used internally for theme and QR; not a universal feature
- `initData` / `initDataUnsafe` — universal — launch.user, startParam, signedPayload, extras.telegram
- `colorScheme` + `themeChanged` — universal — `theme.colorScheme()` / `subscribe`
- `themeParams` — universal slots via `theme.colors()` (`bg_color` → `background`, …); raw object also on `nativeOf('telegram')`. Opt-in CSS: `theme={{ cssVars: true }}` → `--ub-theme-*` (custom prefix / per-platform names supported)
- `version` / `platform` / `isVersionAtLeast` — used for feature gates

Source: https://core.telegram.org/bots/webapps (Bot API Web Apps).
