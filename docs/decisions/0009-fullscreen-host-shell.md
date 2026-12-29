# ADR 0009: Fullscreen host-shell state stays platform-native

Status: superseded by [ADR 0010](0010-scoped-fullscreen-state.md) (2026-12-29)

Context: the 2026-12-28 Minis audit raised fullscreen as a possible universal capability.
`AGENTS.md` and ADR 0004 require a `FeatureMap` entry to describe a concept that exists on at
least two platforms; single-platform capabilities stay in the adapter and are reachable through
`bridge.nativeOf(id)`. Before adding a public feature, the two-host evidence for fullscreen
state and transitions was checked against primary host references on 2026-12-29:

- **Telegram (Bot API 8.0+)** documents a Mini App fullscreen state and lifecycle:
  `isFullscreen`, `requestFullscreen`, `exitFullscreen`, `fullscreenChanged` and
  `fullscreenFailed` (https://core.telegram.org/bots/webapps). This is a Telegram-only host-shell
  capability. It is distinct from `isExpanded` / `expand()` (maximum available height inside the
  normal Telegram window), from `viewportHeight` / `viewportChanged` (size only), and from the
  browser `document.fullscreen` API (a page-level browser capability with different permission,
  user-gesture and exit semantics).
- **MAX** documents viewport measurement (`getViewportSize`) and screen controls
  (https://dev.max.ru/docs/webapps/bridge). The reviewed Bridge reference does not document a
  Mini App fullscreen state, enter/exit calls, and change/failure events matching Telegram's
  lifecycle. The hosted SDK reference was not reachable through the web reader during the audit;
  real-client checks remain pending.
- **Browser/PWA** `document.fullscreen` describes the browser document, not mini-app host chrome;
  it is not a matching second-host contract for the host-shell state above.
- No second mini-app host was found with a documented matching state + transition contract in the
  examined references. Hard-coding a Telegram-shaped feature would breach the two-platform rule
  and force consumers to branch on the host anyway.

Decision:

- **Add no universal `FeatureMap.fullscreen` entry in this slice.** Do not add framework hooks,
  fallbacks, UI, or a `hostShell` abstraction as a substitute.
- **Keep Telegram fullscreen on the native escape hatch.** Consumers call
  `bridge.nativeOf('telegram')` (raw `window.Telegram.WebApp` fields/methods) and guard with
  `isVersionAtLeast('8.0')` where needed. `bridge.nativeOf` already throws
  `platform_unavailable` on other hosts.
- **Keep the viewport feature size-only.** Telegram `viewportHeight` + `viewportChanged` map to
  `FeatureMap.viewport`; `viewportStableHeight`, `isStateStable` and `isExpanded` stay native.
  Fullscreen is not inferred from viewport changes or safe-area insets.
- **Revisit only with documented second-host semantics.** A future universal feature requires a
  second host publishing a documented matching contract (state read plus enter/exit transitions
  and change/failure signals) and a new ADR approving the shared contract.

Future options (recorded, not implemented):

1. If a second mini-app host documents matching immersive/fullscreen state and lifecycle, add a
   `fullscreen` feature with synchronous snapshot + subscription (same pattern as `viewport`) and
   map Telegram's 8.0+ APIs inside its adapter.
2. If hosts converge on a broader host-shell concept (for example hide/show host chrome) without
   documented fullscreen parity, prefer a separately named contract only after two-host evidence;
   do not overload `isExpanded` or browser document fullscreen.
3. If only Telegram remains documented, keep the native escape hatch indefinitely and document
   the Telegram recipe in `docs/platforms/telegram.md` rather than adding a single-host
   `FeatureMap` exception.

Consequences:

- No runtime code, dependency, or bundle change from this ADR; `FeatureMap` and React/Vue exports
  contain no fullscreen API.
- Telegram consumers have one documented path (`nativeOf('telegram')`) and must check
  `isVersionAtLeast('8.0')`; other hosts expose no synthetic fallback.
- The viewport slice (U1) remains independent of fullscreen: no keyboard or fullscreen visibility
  signals are inferred from viewport size or safe-area insets.
- Real-client fullscreen behavior in Telegram remains a manual checklist item; MAX fullscreen
  support must be confirmed from primary docs before a future universal proposal.
