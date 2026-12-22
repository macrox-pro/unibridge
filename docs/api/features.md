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

[Try in the playground](https://macrox-pro.github.io/unibridge/playground/?mock=telegram).
