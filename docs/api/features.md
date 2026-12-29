# Features

`bridge.feature(name)` returns the feature or `undefined`. `bridge.require(name)` throws
`unsupported_feature`. Per-host availability: [capability matrix](../platforms/mapping.md).

Try a host in the [playground](https://macrox-pro.github.io/unibridge/playground/). In a
browser, use the host switcher or `?mock=telegram|vk|ok|max|browser`. The switcher stays off
inside a real Telegram, VK, OK, or MAX WebView.

## `lifecycle`

`ready()` tells the host the app finished loading. `close()` asks the host to close.
Present on every host, including `browser` (`window.close`).

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/).

## `links`

`openLink(url, options?)`. `OpenLinkOptions.telegram.tryInstantView` opens Instant View when
Telegram can render the page.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/).

## `haptics`

`impact(style?, options?)`, `notification(type?, options?)`, `selection(options?)`.
`HapticOptions.max.disableVibrationFallback` is a MAX option.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `backButton`

`show()`, `hide()`, `onClick(handler)`. Prefer the host-control stores from
`createControls` / `useBackButton` when you render chrome.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `closingConfirmation`

`set(enabled)` turns the close prompt on or off.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `theme`

`colorScheme()`, `colors()` (identity-stable until the palette changes), `subscribe(handler)`.
`colors()` is defined on Telegram; other hosts report scheme only.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `storage` / `cloudStorage` / `secureStorage`

`get(key)`, `set(key, value)`, `remove(key)`, `limits`. `createStorage` checks
`maxKeyLength`, `keyPattern`, `maxValueSize` / `valueUnit`. `maxKeys` and `maxTotalBytes`
are recorded on `limits` for the caller; the host enforces those two.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `phone`

`request()` returns `PhoneResult`. Telegram delivers the number to the bot, so `phone` is
absent there. Rejects with `user_declined` when the user refuses.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `dialog`

Telegram-only `FeatureMap` entry: `alert`, `confirm`, `show`. Other hosts use the
`createControls` fallback. `assertDialog` requires a message of 1–256 characters, an optional
title of at most 64, at most 3 buttons, and button ids/text of at most 64; `default` and
`destructive` buttons need text.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `qr`

`scan(options?)`. `QrScanOptions`: `hint`, `max.fileSelect`. Telegram rejects a `hint` longer
than 64 characters with `invalid_argument`. Below Bot API 7.7 the Telegram scanner does not
report closure, so `scan` stays pending until a code is read.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=vk).

## `share`

`share(request, options?)`. `ShareRequest` needs a non-empty `link` and/or `text`.
`ShareOptions.vk.userId` targets a VK user. `assertShareRequest` validates the payload.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=vk).

## `location`

`get()` returns a fix or rejects `user_declined`.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/).

## `safeArea`

`get()`, `subscribe(handler)`. Layer host insets with CSS `env()` through `resolveSafeArea`.
Safe area is a layout inset signal, not keyboard visibility.

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).

## `viewport`

`get()` returns a `ViewportSnapshot` (`{ width, height }`) or `undefined`;
`subscribe(handler)` notifies on resolved changes, including late host data, and returns an
unsubscribe. Both dimensions are CSS pixels of the currently visible app viewport; a complete
pair of finite positive numbers is required, so missing or invalid data is `undefined` rather
than zeros. Equal resolved snapshots are suppressed.

Resolution precedence per axis: provider/plugin viewport override → latest valid host value →
browser fallback. Framework bindings (`useViewport`) apply that chain and expose a `viewport`
override option; consumers never detect the platform.

- Telegram: `viewportHeight` supplies `height`; the missing width comes from browser
  fallback. `viewportChanged` notifies for intermediate and final changes. The JS docs list no
  minimum version for these fields/events, so the adapter validates runtime values instead of
  inventing a gate. `viewportStableHeight`, `isStateStable` and `isExpanded` stay
  platform-specific on `bridge.nativeOf('telegram')`.
- MAX: one async `getViewportSize()` call per session returns string dimensions that are
  parsed as CSS pixels; `get()` is `undefined` before a valid result arrives and rejections or
  invalid pairs leave it `undefined`. The primary Bridge docs do not document a resize event,
  so unibridge makes no live-update claim; results settling after `dispose()` are ignored.
- VK: `VKWebAppGetConfig` supplies initial web config dimensions and `VKWebAppUpdateConfig`
  supplies updates (`viewport_width` / `viewport_height`); valid values are retained per axis
  and missing/invalid axes fall back to browser data (including native/OK contexts without
  documented dimensions). A stale initial response cannot overwrite newer event values.
- Browser/PWA: observes `visualViewport` resize when it exposes valid dimensions, otherwise
  `window` resize with `innerWidth` / `innerHeight`; listeners are removed on `dispose()`.
  SSR/no-window reads return `undefined` without touching DOM globals.

Keyboard visibility is deferred: there is no universal keyboard feature in this slice, and no
portable host visibility signal is documented. Telegram `hideKeyboard()` is a command, not a
state read.

In the playground, the read-only
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
shows the resolved width and height in CSS pixels. Resize the browser preview to watch live
updates, or compare the deterministic `390 × 844` CSS px fixture in the
[Telegram mock](https://macrox-pro.github.io/unibridge/playground/?mock=telegram#viewport-fullscreen)
and [VK mock](https://macrox-pro.github.io/unibridge/playground/?mock=vk#viewport-fullscreen).
`Unknown` means the feature exists but no complete width and height pair is available;
`Unsupported` means no viewport source is exposed.

## `fullscreen`

`FeatureMap.fullscreen` exposes the `FullscreenFeature` interface. Use it to read fullscreen
state and, when supported, enter or exit fullscreen.

### Read the state

`get()` returns a `FullscreenSnapshot` or `undefined`. A snapshot contains `fullscreen` and
`scope`:

- `host-shell`: the mini-app host window, such as Telegram.
- `host-placement`: the mini-app's placement inside its host, such as VK.
- `document-target`: the browser element selected for the Fullscreen API.

`undefined` means the source has no reading yet. It does not mean `false`. The feature may be
absent if no state source or browser API is available. `subscribe(handler)` reports changes to
the value, scope or availability; it returns a function that removes the subscription. Equal
updates are skipped, and the snapshot keeps the same object identity until one of its fields
changes.

### Enter or exit fullscreen

`request()` and `exit()` are optional. Check that a method exists before calling it. They resolve
when the host or browser confirms the change. Calling a method when the requested state already
matches is safe and resolves immediately.

```ts
const fullscreen = bridge.feature('fullscreen')

button.onclick = async () => {
  if (!fullscreen?.request) return
  try {
    await fullscreen.request()
  } catch {
    showFullscreenError()
  }
}
```

Use `exit()` the same way when your app no longer needs fullscreen.

Call browser `request()` directly from a user gesture, such as a button click. Do not put an
`await` or timer before the call. A missing operation or a read-only active source rejects with
`unsupported_feature`. If the host or browser refuses the change, the Promise rejects with
`request_failed`; Telegram's `fullscreenFailed` event uses the same error. A Telegram command
also rejects with `request_failed` when the host confirms with neither event within
`timeouts.fullscreenTransitionMs` (default 10 seconds), so one unanswered command does not block
later ones. While a transition is
running, repeated calls in the same direction share one Promise and an opposite call rejects.
After `bridge.dispose()`, pending and retained commands reject with `not_connected`. Disposal
cannot cancel a command already sent to the host or browser.

### Choose a source

Pass `fullscreen` to `createBridge` to choose which source to read and control:

- `host-first` (default): show a true host reading first; if the host is not fullscreen, a true
  browser target is still reported. When neither is fullscreen, a known host reading is used.
  Commands target the active source. When none is active, they prefer a host command and fall
  back to the browser API. A read-only VK placement cannot be exited through the browser API.
- `host-only`: read and call the host source only. The DOM is not read or changed.
- `browser-only`: read and call the browser target only. Host readings and commands are ignored.
- `false`: remove the `fullscreen` feature.

Use `resolveBrowserTarget(document)` to choose the element tracked by the browser API. It defaults
to `document.documentElement`. Returning `null` means the target is not available yet. The browser
reading stays `undefined` until the target can be resolved. The browser source is also unavailable
when the Fullscreen API is disabled or missing. The browser compares the selected element with
`document.fullscreenElement` and listens for `fullscreenchange`. PWA standalone mode does not
count as DOM fullscreen.

Telegram exposes host commands when its runtime supports them. VK reports host placement but
does not expose host commands. Browser, OK and MAX use the browser source when available. See the
[platform capability matrix](../platforms/mapping.md) for host support. React and Vue
`useFullscreen` return state; use `useFeature('fullscreen')` in an event handler to call controls.

In the playground, the
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
shows the current value and its source. `Unknown` means a source exists but has no reading;
`Unsupported` means no fullscreen source is available. Compare the
[Telegram mock](https://macrox-pro.github.io/unibridge/playground/?mock=telegram#viewport-fullscreen)
(`host-shell`), the
[VK mock](https://macrox-pro.github.io/unibridge/playground/?mock=vk#viewport-fullscreen)
(`host-placement`), and the
[browser preview](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
(`document-target`, following `fullscreenchange`).
