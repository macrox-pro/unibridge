# Features

`bridge.feature(name)` returns the feature or `undefined`. `bridge.require(name)` throws
`unsupported_feature`. Per-host availability: [capability matrix](../platforms/mapping.md).
Source of the contracts: `packages/core/src/types.ts`.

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

`FeatureMap.fullscreen` combines state and optional controls (`FullscreenFeature`): `get()`
returns a `FullscreenSnapshot`
(`Readonly<{ fullscreen: boolean; scope: 'host-shell' | 'host-placement' | 'document-target' }>`)
or `undefined`; `subscribe(handler)` notifies when the boolean, scope or knownness changes and
returns an unsubscribe. Equal boolean-and-scope readings are suppressed and snapshot identity
is stable between changes. `undefined` means unknown, not `false`; the feature itself is
absent when no eligible source exists. `request?(): Promise<void>` and `exit?(): Promise<void>`
are available when the configured policy has a candidate controller. A call can still reject
with `unsupported_feature` if its target lacks the concrete API or the active source is
read-only (for example, VK placement).

Operations reject with `unsupported_feature` if their selected API or target is unavailable,
and with `request_failed` when the host or browser refuses the operation. Telegram's
`fullscreenFailed` event is mapped into that rejection. Each Promise resolves after the source
confirms the transition: Telegram uses `fullscreenChanged`, and the browser uses its
Fullscreen API Promise. Calls are idempotent when the composed state is already in the requested
state. Browser `request()` must be called directly from a user gesture; do not defer it behind a
timer or an unrelated `await`.

Concurrent calls for the same transition share its result; an opposite command rejects with
`request_failed` while the transition is pending. After `bridge.dispose()`, retained controls and
pending operations reject with `not_connected`. Disposal cannot cancel a command already sent to
the host or browser, so the underlying fullscreen state may still change.

```ts
const fullscreen = bridge.require('fullscreen')

button.onclick = () => {
  if (fullscreen.request) void fullscreen.request()
}

exitButton.onclick = () => {
  if (fullscreen.exit) void fullscreen.exit()
}
```

Configure sources through `createBridge({ fullscreen })` (`FullscreenOptions`):

- `policy: 'host-first'` (default): when a true snapshot exists, `request()` is idempotent and
  `exit()` targets that snapshot's source. If no source is currently fullscreen, operations
  prefer a host controller and fall back to browser controls when the host does not expose one.
  For state, a true host reading wins; a true browser-target reading also wins so browser
  fallback can be observed, while a known host false remains preferred when the browser target
  is not fullscreen. A read-only host placement cannot be exited by the browser command.
- `policy: 'host-only'`: reads only the host source and never touches the DOM.
- `policy: 'browser-only'`: ignores host readings and reads only the browser target.
- `fullscreen: false`: removes the feature.

Host adapters own their reading and scope; core composes precedence and cleanup without
platform-ID branching. Consumers inspect `scope` instead of detecting the host:

- Telegram (`host-shell`): Bot API >= 8.0 (`isVersionAtLeast('8.0')`) and a runtime boolean
  `isFullscreen`; `fullscreenChanged` notifies and the listener is removed on `dispose()`.
  The SDK's default `false` below 8.0 is not treated as an explicit reading, so browser
  fallback can apply. Bot API >= 8.0 maps `requestFullscreen()`, `exitFullscreen()` and
  `fullscreenFailed` to the common controls; each control is available when the runtime exposes
  that command and the event listener API needed to settle it.
- VK (`host-placement`): `VKWebAppGetConfig` / `VKWebAppUpdateConfig` `integration` maps
  `fullscreen` and `popup_fullscreen` to `true`, `content` and `popup` to `false`, and missing
  or unrecognized values to unknown. The adapter subscribes before `VKWebAppInit`, protects
  newer events from stale initial responses, and preserves the last reading when a partial
  update omits `integration`. OK has no host reading.
- Browser (`document-target`): compares identity with `document.fullscreenElement` against
  the configured application target (`resolveBrowserTarget(document)`, defaulting to
  `document.documentElement`) and listens to `fullscreenchange`. A missing or permission-blocked
  Fullscreen API (`document.fullscreenEnabled !== true`), a missing `fullscreenElement` or an
  unresolved target stays unknown (`undefined`) rather than fabricated `false`; an available
  API with an unresolved target can become readable later. PWA display-mode is not DOM
  fullscreen.
- MAX has no documented host fullscreen source; it uses the browser fallback when policy and
  browser capability allow it and reports unknown otherwise.

React and Vue `useFullscreen` bindings expose state only; use `useFeature('fullscreen')` to
reach optional controls from an event handler. See ADR 0010
(`docs/decisions/0010-scoped-fullscreen-state.md`) for the state decision and ADR 0011
(`docs/decisions/0011-fullscreen-control.md`) for command routing; ADR 0011 supersedes ADR 0010.

In the playground, the read-only
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
shows an explicit `true` or `false` plus its scope (`host-shell`, `host-placement`, or
`document-target`). `Unknown` means the feature exists but the active source has no reading;
`Unsupported` means no source is available, and scope is omitted in both cases. Compare the
[Telegram mock](https://macrox-pro.github.io/unibridge/playground/?mock=telegram#viewport-fullscreen)
(`host-shell`), the
[VK mock](https://macrox-pro.github.io/unibridge/playground/?mock=vk#viewport-fullscreen)
(`host-placement`), and the
[browser preview](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
(`document-target`, following `fullscreenchange`).
