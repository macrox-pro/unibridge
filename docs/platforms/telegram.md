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
- `viewportHeight` + `viewportChanged` — universal — `viewport.get()` / `subscribe()`: current visible height drives `height`; intermediate and final events notify; listener is removed on `dispose()`. No documented minimum version, so runtime values/methods are validated
- `viewportStableHeight` / `isExpanded` / `expand` — nativeOf — Telegram-only stable/expanded state (not in the universal `ViewportSnapshot`)
- `isFullscreen` + `fullscreenChanged` (Bot API >= 8.0) — universal — `fullscreen` (`host-shell`): gated on `isVersionAtLeast('8.0')` and a runtime boolean so the SDK default `false` on older clients is not an explicit reading; `fullscreenChanged` notifies and the listener is removed on `dispose()`
- `requestFullscreen` / `exitFullscreen` / `fullscreenFailed` (Bot API >= 8.0) — universal — `fullscreen.request()` / `exit()` invoke the host and reject on `fullscreenFailed`; methods are exposed when the host has both commands and event support. A command the host confirms with neither event rejects with `request_failed` after `timeouts.fullscreenTransitionMs` (default 10 s)
- `lockOrientation` / `unlockOrientation` — nativeOf
- `setHeaderColor` / `setBackgroundColor` / `setBottomBarColor` — nativeOf
- `hideKeyboard` — nativeOf — command only; not a keyboard visibility signal

Keyboard visibility is not a universal feature in this slice: `safeArea` is layout inset only,
`viewport` is size only, and `hideKeyboard()` does not report whether a keyboard is open.

## Feedback and dialogs

- `HapticFeedback.impactOccurred` / `notificationOccurred` / `selectionChanged` — universal — haptics (>= 6.1)
- `showAlert` — universal — dialog.alert (>= 6.2)
- `showConfirm` — universal — dialog.confirm (>= 6.2)
- `showPopup` — universal — dialog.show (>= 6.2)
- `showScanQrPopup` / `closeScanQrPopup` — universal — qr.scan (>= 6.4); closure via `scanQrPopupClosed` from 7.7
- `readTextFromClipboard` — nativeOf

## Storage and biometrics

- `CloudStorage.*` — universal — cloudStorage (>= 6.9); key 1–128 `[A-Za-z0-9_-]`, value <= 4096 chars, max 1024 keys; missing key returns `""` → mapped to `null` (`emptyValueIsAbsent`)
- `DeviceStorage.*` — universal — storage (>= 9.0); up to 5 MB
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

- `onEvent` / `offEvent` — used internally for theme, viewport, fullscreen, safe area and QR; not a universal feature
- `initData` / `initDataUnsafe` — universal — launch.user, startParam, signedPayload, extras.telegram
- `colorScheme` + `themeChanged` — universal — `theme.colorScheme()` / `subscribe`
- `viewportHeight` + `viewportChanged` — universal — `viewport.get()` / `subscribe()`; browser data supplies the width axis, and a missing/invalid host height falls back to browser data
- `isFullscreen` + `fullscreenChanged` (>= 8.0) — universal — `fullscreen.get()` / `subscribe()` with scope `host-shell`; below 8.0 or with a missing/non-boolean value the host reading is unknown so browser fallback may apply; a true host reading wins, while a true browser-target reading remains visible even beside host `false`
- `requestFullscreen` / `exitFullscreen` / `fullscreenFailed` (>= 8.0) — universal — `fullscreen.request()` / `exit()` dispatch host commands; a failure event rejects the pending operation, an unconfirmed command rejects with `request_failed` after `timeouts.fullscreenTransitionMs`, and listeners are removed on `dispose()`
- `themeParams` — universal slots via `theme.colors()` (`bg_color` → `background`, …); raw object also on `nativeOf('telegram')`. Opt-in CSS: `theme={{ cssVars: true }}` → `--ub-theme-*` (custom prefix / per-platform names supported)
- `version` / `platform` / `isVersionAtLeast` — used for feature gates

Source: https://core.telegram.org/bots/webapps (Bot API Web Apps).
