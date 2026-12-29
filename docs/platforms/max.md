# MAX Bridge methods

Labels: `universal`, `nativeOf`, `not wrapped`. Methods refer to `window.WebApp`.

## Core

- `ready` — universal — lifecycle.ready
- `close` — universal — lifecycle.close
- `openLink` — universal — links.openLink
- `openMaxLink` — nativeOf
- `getLaunchContext` — nativeOf
- `getViewportSize()` — universal — `viewport`: one async snapshot per session; string `width` / `height` parsed to CSS pixels; `get()` is `undefined` until a valid pair arrives; invalid/rejected/missing method results stay `undefined`; late results after `dispose()` are ignored. The primary Bridge reference does not document a resize event, so no live host-resize update is claimed
- Fullscreen — absent on MAX host — no documented host fullscreen state or source; `FeatureMap.fullscreen` uses browser `document-target` state and candidate `request()` / `exit()` controls when the document Fullscreen API is eligible and policy allows it; a call rejects if the target or operation is unavailable, and the state stays unknown if the target cannot be read
- Geolocation — absent — MAX Bridge has no WebApp location API (`request_geo_location` is a bot keyboard button only)
- `requestScreenMaxBrightness` / `restoreScreenBrightness` — nativeOf
- `enableVerticalSwipes` / `disableVerticalSwipes` — nativeOf
- `lockOrientation` / `unlockOrientation` — nativeOf

## Host controls and dialogs

- `BackButton.show/hide/onClick/offClick/isVisible` — universal — backButton
- `enableClosingConfirmation` / `disableClosingConfirmation` — universal — closingConfirmation
- Native alert/confirm/popup — not wrapped — MAX Bridge does not expose Telegram-style dialogs; `dialog` is absent

## Feedback and QR

- `HapticFeedback.impactOccurred/notificationOccurred/selectionChanged` — universal — haptics on ios/android; option `max.disableVibrationFallback`
- `openCodeReader(fileSelect?)` — universal — qr.scan; option `max.fileSelect` (default `true`)

## Storage and biometrics

- `DeviceStorage.*` — universal — storage on ios/android
- `SecureStorage.*` — universal — secureStorage on ios/android; max 10 keys
- `BiometricManager.*` — not wrapped — biometrics scheduled later
- `NfcManager.*` — not wrapped — NFC is Android-only and single-platform
- `PermissionsManager.*` — nativeOf — camera/mic access for getUserMedia flows

## Sharing and files

- `shareContent` — universal — share on ios/android only (absent on web/desktop); cancel → `user_declined`
- `shareMaxContent` — not wrapped — mid/chatType flow is not the link/text share feature
- `downloadFile` — not wrapped — download scheduled later
- `requestContact` — universal — phone.request; returns `phone` plus proof fields

## Data

- `initData` / `initDataUnsafe` — universal — launch.user, startParam, signedPayload, extras.max
- `platform` / `version` — used for feature gates (haptics/storage only on mobile)
- Keyboard visibility — absent — no portable signal in this slice; `viewport` is size-only and `safeArea` is not a keyboard state

Source: https://dev.max.ru/docs/webapps/bridge and `https://st.max.ru/js/max-web-app.js`.
