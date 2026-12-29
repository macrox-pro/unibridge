# ADR 0010: Source-scoped fullscreen state

Status: superseded by accepted [ADR 0011](0011-fullscreen-control.md) (2026-12-29). Supersedes
[ADR 0009](0009-fullscreen-host-shell.md).

Context: ADR 0009 rejected a universal fullscreen entry because Telegram's Bot API 8.0+
`isFullscreen` / `fullscreenChanged` host-shell state had no matching second-host contract and
the browser Fullscreen API was treated only as a different concept. The owner then selected a
source-scoped read-only contract. Three surfaces report related but non-identical state:

- **Telegram (Bot API 8.0+)** reports `host-shell` state through `isFullscreen`,
  `fullscreenChanged` and `fullscreenFailed`; older clients default `isFullscreen` to `false`
  without supporting the state, so that default must not be mistaken for an explicit reading.
- **VK** config events (`VKWebAppGetConfig` / `VKWebAppUpdateConfig`) carry documented
  `integration` values: `fullscreen` and `popup_fullscreen` mean expanded placement, while
  `content` and `popup` mean normal placement (`host-placement`). OK shares the VK bridge but
  has no documented host fullscreen source in the reviewed contract.
- **MAX** documents no host fullscreen source in the reviewed SDK.
- **Browser** `document.fullscreenElement` reports whether the application's own element is
  the fullscreen target (`document-target`), with different permission, user-gesture and exit
  behavior from host chrome.

Treating these as one unscoped boolean would hide semantic differences; deferring the whole
capability would withhold a useful cross-platform signal. A snapshot with a source scope plus
host-first browser fallback makes the difference explicit while satisfying the two-host rule
(Telegram and VK host readings, plus the browser target as a fallback).

Decision:

- Add read-only `FeatureMap.fullscreen`. `FullscreenFeature.get()` synchronously returns
  `FullscreenSnapshot | undefined`, where `FullscreenSnapshot` is
  `Readonly<{ fullscreen: boolean; scope: 'host-shell' | 'host-placement' | 'document-target' }>`.
  `subscribe(handler)` returns an unsubscribe and notifies when the boolean, scope or knownness
  changes. Equal boolean-and-scope readings are suppressed, snapshot identity is stable between
  changes, and `undefined` means unknown, never fabricated `false`.
- Add `CreateBridgeOptions.fullscreen?: false | FullscreenOptions` with
  `policy?: 'host-first' | 'host-only' | 'browser-only'` (default `'host-first'`) and
  `resolveBrowserTarget?: (document: Document) => Element | null` (default
  `document.documentElement`). An explicit host snapshot, including `false`, is authoritative
  under `host-first` and never triggers browser fallback; absent, unsupported or unknown host
  data may use the browser target. `host-only` never reads the DOM, `browser-only` ignores host
  readings, and `false` removes the feature. No eligible source means no feature.
- Host adapters own their scope and reading. Telegram gates the host reading on
  `isVersionAtLeast('8.0')` plus a runtime boolean `isFullscreen` and owns `host-shell`. VK owns
  `host-placement`, subscribes to `VKWebAppUpdateConfig` before `VKWebAppInit`, protects newer
  events from stale initial config responses, maps the four documented `integration` values
  and treats missing or unrecognized values as unknown while preserving the last value on
  partial updates. OK and MAX provide no host feature; they use only browser fallback.
- Core composes host and browser sources in `fullscreen.ts` and owns precedence, snapshot
  stability and listener cleanup, using an adapter-provided feature rather than platform ids.
  A blocked or missing browser Fullscreen API (`document.fullscreenEnabled !== true`), missing
  `fullscreenElement`, or unresolved target is unknown rather than `false`; an available API
  with an unresolved target can become readable later. The browser target is compared by
  identity with `document.fullscreenElement`, listens to `fullscreenchange`, and is released
  when the session disposes.
- Framework `useFullscreen` bindings in `@unibridge/react` and `@unibridge/vue` expose the same
  read-only state with provider/plugin configuration pass-through, stable snapshots, SSR and
  initial-hydration `undefined` snapshots, reconnection handling and cleanup. They add no
  visual controls or presenters.

Why commands remain native/direct: entering or leaving fullscreen is not a uniform operation.
Telegram's `requestFullscreen` / `exitFullscreen` control host-shell chrome with Telegram's own
version, gesture and failure rules; VK placement is configured by the host/client; the browser
Fullscreen API requires a user gesture, an allowed element and permission policy. A universal
enter/exit method would either invent semantics or hide host-specific failure modes, so commands
and `fullscreenFailed` remain on `bridge.nativeOf('telegram')` or direct host/DOM APIs. The
universal feature is only the shared observable state.

Why browser fallback differs: host scopes describe host-controlled presentation (Telegram shell
chrome, VK placement), whereas `document-target` describes only the application DOM element and
is available solely when the browser Fullscreen API is enabled and a target resolves. PWA
display-mode is not accepted as a substitute. Consumers branch on `scope`, never on platform id,
and future platforms can add an adapter feature with an explicit scope without changing
consumers or introducing a closed platform list.

Sources: [Telegram Mini Apps](https://core.telegram.org/bots/webapps) (Bot API 8.0+ fullscreen
fields/events), [VK Bridge](https://dev.vk.ru/ru/mini-apps/bridge) and
[`@vkontakte/vk-bridge`](https://github.com/VKCOM/vk-bridge) config `integration` values, and
the [Fullscreen API](https://fullscreen.spec.whatwg.org/).

Consequences:

- Adds public types/options, adapter host readings, core composition, React/Vue state bindings,
  deterministic mock fixtures/events, playground capability reporting and documentation.
- No runtime dependency is added and lazy adapter imports/bundle isolation are unchanged.
- Real-client fullscreen behavior (Telegram old/new clients and events, VK placement/events,
  MAX/OK permission-dependent browser fallback, browser target/blocked iframe, PWA
  display-mode independence) stays pending in
  [manual-verification.md](../platforms/manual-verification.md); automated evidence is limited
  to unit, SSR and deterministic mock/browser-fake tests.
- Supersedes ADR 0009 and keeps viewport size-only and independent of fullscreen.
