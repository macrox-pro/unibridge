# ADR 0011: Source-aware fullscreen controls

Status: accepted (2026-12-29). Supersedes [ADR 0010](0010-scoped-fullscreen-state.md).

Context: ADR 0010 established one observable state surface for Telegram host-shell fullscreen,
VK host-placement, and the browser document target. Telegram and the browser can change state,
but VK only reports a placement selected by its host. Sharing the state without commands leaves
applications to branch into native SDKs or the DOM for common user actions.

The reviewed web mini-app SDK contracts show that commands need source-aware routing:

- Telegram Bot API 8.0+ documents `requestFullscreen()`, `exitFullscreen()`,
  `fullscreenChanged` and `fullscreenFailed`.
- Yandex Games documents Promise-based `screen.fullscreen.request()` and `.exit()` and notes
  that browser fullscreen switching may require a user command.
- Discord Activities use a bridged embedded web app, but the reviewed Embedded App SDK reference
  does not expose a fullscreen command.
- LINE LIFF documents Compact, Tall and Full app sizes selected during app registration, with no
  runtime fullscreen command in the reviewed LIFF reference.
- The browser Fullscreen API requires user activation for entry and can be blocked by
  Permissions Policy or client support.

Decision:

- Keep `FeatureMap.fullscreen` as the source-scoped state surface from ADR 0010 and add optional
  `request?(): Promise<void>` and `exit?(): Promise<void>` operations. A missing method means no
  selected controller is available for that operation; methods never silently no-op because a
  source is missing.
- Resolve after the host transition event or browser Fullscreen API Promise completes. Calls are
  idempotent when the composed state is already fullscreen for `request()` or already outside
  the selected source for `exit()`. Missing APIs/targets reject with `unsupported_feature`;
  host or browser refusals reject with `request_failed`. Telegram's `fullscreenFailed` event
  maps `UNSUPPORTED` to `unsupported_feature` and other failures to `request_failed`.
- `FullscreenOptions.policy` governs both reads and operation routing. `host-only` reads and
  controls only the adapter source. `browser-only` reads and controls only the configured
  document target. Under `host-first`, a currently active true snapshot routes `exit()` to its
  source; a read-only host placement rejects as unsupported. With no active true snapshot,
  commands prefer host operations, then use browser operations when a host operation is absent.
  `request()` is a no-op whenever the composed state is already true.
- Host-first state precedence preserves the actual browser fallback: a true host reading wins,
  then a true browser-target reading, then a known host false, then the browser reading. This
  allows `document-target` to represent a browser request alongside a host false without
  claiming that VK placement is controlled by the browser.
- Telegram Bot API 8.0+ maps host commands and `fullscreenFailed` through the common feature.
  Older Telegram clients can use browser fallback when available. VK placement stays
  read-only; VK, OK and MAX can use the browser target when policy, API and target allow it.
- Browser `request()` must be invoked synchronously from a user gesture. Framework hooks keep
  their existing state-only return types; React and Vue apps call the commands through
  `useFeature('fullscreen')` or `useBridge()` in the event handler. The playground calls from
  its button click handler.

Why optional Promise controls: Yandex Games and Telegram both provide action-shaped APIs, while
browser entry can reject and SDKs such as the reviewed Discord Activity and LIFF surfaces may
have no runtime command at all. Promise results make host/browser failure observable without
adding a dependency or pretending that a placement state can be changed by an unrelated source.

Sources: [Telegram Mini Apps](https://core.telegram.org/bots/webapps),
[Yandex Games SDK](https://yandex.com/dev/games/doc/en/sdk/sdk-params),
[Discord Embedded App SDK](https://docs.discord.com/developers/developer-tools/embedded-app-sdk),
[LIFF API reference](https://developers.line.biz/en/reference/liff),
[LIFF app registration](https://developers.line.biz/en/docs/liff/registering-liff-apps/), and
[MDN Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API).

Consequences:

- Public core types, Telegram adapter, browser composition, mock, playground and API/platform
  docs expose or exercise enter/exit while retaining the existing `useFullscreen` snapshot shape.
- No runtime dependency is added; lazy adapter import boundaries are unchanged.
- Unit tests cover command routing, active-source exit, host and browser errors, mocks and
  framework snapshot updates. Real-client Telegram event and permission behavior plus browser
  fallback in VK/OK/MAX remain pending in
  [manual-verification.md](../platforms/manual-verification.md).
