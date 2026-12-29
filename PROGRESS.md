# PROGRESS

Important project milestones only. Newest first.

## 2026-12-30: Configurable host timeouts and signed payload shape

`createBridge({ timeouts })` (`BridgeTimeouts`) bounds the waits that depend on the host:
`sdkLoadMs` (default 15000) fails `connect()` with `sdk_load_failed` when an SDK script fires
neither `load` nor `error`, and `fullscreenTransitionMs` (default 10000) rejects a Telegram
fullscreen command with `request_failed` when the host confirms with neither event. Invalid
values fail `createBridge` with `invalid_argument`; adapters read the resolved values from
`AdapterContext.timeouts`. `verifySignedPayload` returns `malformed` instead of throwing for a
payload that is not an object with a non-empty string `raw`. Missing VK `vk_ts` stays a
documented lenient case (OK hosts omit it). The MAX adapter registers no host listeners, so
only the SDK timeout applies to it; its refusal mapping and forwarders gained tests.

## 2026-12-29: Fullscreen controls and transition lifecycle

`FullscreenFeature` now exposes optional Promise-based `request()` / `exit()` controls. Host-first
routes commands to the active snapshot source, otherwise prefers host controls and falls back to
the browser Fullscreen API; read-only VK host placement rejects on exit. Browser requests are
dispatched synchronously from the caller to preserve user activation. Telegram Bot API 8.0+
commands and `fullscreenFailed` settle the shared operations. Matching in-flight commands share a
Promise, opposing commands reject, and disposal rejects pending and retained commands. Mock,
React/Vue state tests, playground Actions and API/platform docs cover the contract. ADR 0011
supersedes ADR 0010. Real-client Telegram command outcomes, VK/OK/MAX browser permissions and
user activation, and browser target/PWA independence remain pending in
`docs/platforms/manual-verification.md`.
Verified after the playground update: `yarn format` and `yarn verify` exit 0 (314 unit tests,
36 e2e; docs and all platform playground variants build).

## 2026-12-29: Consumer docs links

Published documentation links to public API and platform pages instead of repository-only ADRs,
task records or implementation files. A docs coverage check prevents these references from
returning.

## 2026-12-29: Playground presentation-state demo and desktop layout

Done: the playground has a read-only Viewport & fullscreen panel using the public React hooks,
showing CSS-pixel dimensions and fullscreen scope with distinct pending, unknown and unsupported
states. The desktop dashboard, capability tiles and theme tiles wrap and align without horizontal
overflow while keeping the existing mobile order. The docs home and feature reference link to
the live panel; platform mapping and manual checks distinguish browser/mock evidence from
real-client verification. Open PR: [#55](https://github.com/macrox-pro/unibridge/pull/55),
branch `feat/playground-viewport-fullscreen-demo`.

Verified: independent review passed; Playwright mock project 31/31, docs coverage 3/3,
`yarn format:check` and `yarn verify` exited 0 (299 unit tests, 36 e2e, no warnings or skipped
checks). Browser layout evidence at 375, 767, 768, 1024 and 1440 CSS px is in the ignored
`.agent-runs/evidence/playground-042/` directory. Next: review and merge PR #55; real Telegram,
VK, MAX and browser behavior remains in `docs/platforms/manual-verification.md`.

## 2026-12-29: Scoped fullscreen state (supersedes U4 deferral)

Done: `FeatureMap.fullscreen` with read-only `FullscreenSnapshot` (`fullscreen` + `scope`:
`host-shell` | `host-placement` | `document-target`) and `FullscreenFeature.get/subscribe`;
`CreateBridgeOptions.fullscreen` supports `false`, `host-first` (default), `host-only`,
`browser-only` and `resolveBrowserTarget` (default `documentElement`). Core `fullscreen.ts`
composes host/browser sources with stable snapshots, duplicate suppression, scope/knownness
notifications, explicit host `false` authority and session-dispose cleanup. Telegram maps Bot
API 8.0+ `isFullscreen` + `fullscreenChanged` (runtime boolean, `host-shell`; default false
below 8.0 ignored) with cleanup; VK maps `VKWebAppGetConfig`/`VKWebAppUpdateConfig`
`integration` (`fullscreen`/`popup_fullscreen` true, `content`/`popup` false, missing/unrecognized
unknown, `host-placement`) with a pre-init subscription, stale-initial guard and partial-update
preservation; OK and MAX have no host source and use browser fallback only. Browser compares
`document.fullscreenElement` by identity with the configured target, listens to
`fullscreenchange`, and treats missing/blocked APIs or unresolved targets as unknown (not PWA
display-mode). React/Vue `useFullscreen` expose SSR/hydration-safe stable state with
provider/plugin `options.fullscreen` pass-through and cleanup; mock provides scoped fixtures,
`fullscreen` option and `MockNative.publishFullscreen(value)`; playground report includes
`fullscreen`. ADR 0010 (`docs/decisions/0010-scoped-fullscreen-state.md`) supersedes ADR 0009;
AGENTS.md adds the source-aware cross-platform design rule; API/platform/manual docs and
ROADMAP updated. Verified: focused tests red then green per slice; `yarn test` 299 unit tests;
`yarn format` and `yarn verify` exit 0 with zero warnings. Pending real-client checks:
Telegram old/new fullscreen behavior and events, VK placement/integration events, MAX/OK
permission-dependent browser fallback, browser default/custom target and blocked iframe, PWA
display-mode independence.

## 2026-12-29: Viewport contract (U1) and fullscreen decision (U4)

Done: `FeatureMap.viewport` with synchronous `get()` / `subscribe()` snapshots of
`{ width, height } | undefined` in CSS pixels (complete positive pair only) and shared
`resolveViewport` / `readBrowserViewport` helpers. Browser/PWA observes `visualViewport`
else `innerWidth`/`innerHeight` and cleans up on dispose; Telegram uses runtime-validated
`viewportHeight` + `viewportChanged` (stable/expanded fields stay on `nativeOf`); MAX parses
one async `getViewportSize()` string snapshot with a late-result disposal guard and no resize
claim; VK uses `VKWebAppGetConfig` / `VKWebAppUpdateConfig` per-axis values with browser
fallback for native/OK. React/Vue `useViewport` resolves provider/plugin `viewport` override →
host → browser per axis with value-stable snapshots, SSR server snapshots and cleanup. Mock
defaults to a deterministic `390×844` viewport fixture with `publish` helper and `viewport`
option; playground capability report lists `viewport`. Keyboard visibility is deferred (no
universal keyboard feature). U4 records Telegram Bot API 8.0+ fullscreen evidence and adds no
universal entry in `docs/decisions/0009-fullscreen-host-shell.md`. Docs updated across API,
platform mapping/inventories, manual verification (automated/mock vs real-client checks),
ROADMAP and ARCHITECTURE. Verified: focused tests red then green per slice; `yarn format` and
`yarn verify` exit 0 (270 unit tests, 24 e2e, zero warnings). Pending real-client checks:
Telegram resize/expand timing, MAX snapshot/rotation, VK/OK web config, browser/PWA resize.

## 2026-12-28: Minis integration audit review

Reviewed and revised `01-unibridge-audit.md` against current source, repository docs, and primary
Telegram, MAX, and VK references. The audit now includes VK's runtime viewport config in web
contexts, separates keyboard signals from viewport sizing, marks MAX vertical-swipe support
unverified, and applies ADR 0007 as the current headless fallback boundary unless an owner-approved
ADR changes it. Its backlog and cross-references were tightened and primary host references added.
No product implementation or real-client checks were part of this review; `yarn verify` was not run.
Next: settle Minis' viewport and keyboard contract and verify MAX swipe support before turning those
candidate features into public API work.

## 2026-12-26: Build diagnostics

The docs gate enforces 500 kB per JS chunk and 700 kB for the lazy Mermaid runtime and
parser. The home page still loads 170 KiB of 320 KiB. Playwright translates NO_COLOR before
spawning workers. The playground imports createBridge statically and keeps mocks lazy.

## 2026-12-26: Agent guidance

Private helper extraction now requires caller evidence or a concrete exception. Plans group
logic with behavior. Independent review passed. With loopback access,
`yarn verify` exited 0 (235 unit tests and 24 e2e tests). VitePress chunk size and terminal
color warnings remain.

## 2026-12-22: Playground host preview and docs site gaps

Done: the published playground ships a browser host switcher and `?mock=` preview that never
activate inside a real Telegram, VK, OK, or MAX WebView. Telegram mock now includes `phone`
and `qr`; mock `browser` has no mini-app user; unknown `?mock=` values warn. The playground
links to Docs, the capability matrix, Manual verification, and GitHub. The API reference is
split into core, features, React, Vue, and signed-payload pages. Canonical URLs, last-updated
zone labels, top-nav API, on-site React/Vue sections, and local docs → local playground links
are in place. `yarn verify` builds the docs and runs `check:site`; Pages runs typecheck before
publish. `yarn verify` exited 0.

## 2026-12-22: Documentation audit fixes

Done: aligned docs with the implemented API (`resolveThemeCssNames(platform)`,
`readCssSafeArea(win)`, mock options, `createStorage` informational limits, `nativeOf` as
`unknown`, pre-connect `feature`/`supports`). Recorded the Telegram-only `FeatureMap.dialog`
exception and the Vue provider `bridge` identity behavior. Added MIT `LICENSE`, pinned
`npmMinimalAgeGate: 1d`, linked platform and prior-art sources, and renamed heading
fragments so GitHub and Pages share `#standalone-pwa-with-vite-pwa` and
`#browser-and-standalone-pwa`. `docs-coverage.test.ts` now checks selected signatures.
`yarn verify` exited 0.

## 2026-12-21: Site diagram fits the column, highlighted runtime flow

Done: the Three-Layer Architecture diagram is redrawn as one node per layer (core → react/vue →
app, dependency dotted edges), natural size 578×590 inside the 688 px text column — no scaling and
no horizontal scroll on desktop; on phones it keeps natural size and scrolls inside its container.
The Runtime flow sketch in `ARCHITECTURE.md` and `docs/how-it-works.md` is now a ```ts fence, so
Shiki highlights it and it gets the language label. The diagram work is fully off the critical
path: mermaid is imported only once the section nears the viewport and `requestIdleCallback` fires
(no forced deadline), a spinner placeholder reserves the final height meanwhile, and everything is
cancelled on unmount — measured: zero long tasks and zero mermaid requests before scrolling,
2–3 ms interaction cost.

## 2026-12-21: Site preload budget and build stamp

Done: mermaid is imported dynamically by `docs/.vitepress/theme/mermaid-diagram.ts`, so only a page
with a diagram downloads it. `vitepress-plugin-mermaid` had put mermaid into the app entry: every page
preloaded 2.2 MB of JS in 45 files and the first paint doubled (6.3 s to 13.1 s on a 400 ms / 25 KB/s
profile). The home page is back to 4 files and 169 KB. `yarn check:site` (run by `yarn pages:build`)
fails the build when the first page exceeds its JS preload budget. The menu bar shows the package
version with the commit and build time behind it; `site/build.json` carries the same values
(`scripts/build-info.mjs`, `GITHUB_SHA` from the Pages workflow). Also: the stock brand underline is
removed from the navbar, and diagram labels no longer lose their last line to the article's `p`
styles.

## 2026-12-20: Joint release 0.4.0 — published

Done: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue` and
`@unibridge/signed-payload` `0.4.0` on npm with provenance (tag `v0.4.0`, commit `af2504d`).

## 2026-12-20: Audit hardening (tasks `r01`–`r08`)

Merged as `90e7d2e`. One task file per slice (task files stay out of git, see the owner rule of
2026-12-20). Done: `r01` — local editor and agent state is ignored, scripts resolve the repo root
portably and clean every workspace, publishing is idempotent (`scripts/publish-packages.mjs`),
Pages builds run lint and unit tests first, GitHub Actions are pinned to commit SHAs and updated
by Dependabot. Done: `r02` — `dispose()` aborts an in-flight connect (generation counter, late
sessions are disposed), notifies subscribers with the idle snapshot, keeps subscriptions;
a failed connect can be retried; `force` with an unregistered platform fails instead of silently
connecting the browser; `setDriver` hides the outgoing driver; the dialog queue entry is built
without a placeholder cast. Done: `r03` — `Environment.rawHash` snapshot (VK `startParam` reads
it), the Telegram session releases its `themeChanged` listener on `dispose()`, a VK launch
requires a non-empty `sign`, and the cached VK launch is rewritten only when it changes. Done:
`r04` — `verifySignedPayload` returns only the signed `vk_*` parameters for `vk-launch-params`
in `fields`; docs and package README state the semantics and the replay risk without `vk_ts`.
Done: `r05` — one internal snapshot helper per React package, value-stable `useThemeColors`,
`useMainButton`/`useSecondaryButton` no longer re-drive a native driver for an equal inline
config (stable `onClick` wrapper), `<ControlSlot>` registers before paint, the provider disposes
a bridge it created and throws `invalid_argument` on a changed `bridge` prop, tests use a real
`renderToString` server snapshot. Done: `r06` — the same snapshot helper for Vue, provider
disposes what it created, typed provider outlets (no `as never`), the plugin skips auto-connect
during SSR, and parity tests (LIFO back button, safe-area publish, SSR plugin, provider dispose)
now match React. The Vue FIFO dialog test also drains its queue now that provider unmount
rejects pending dialogs. Done: `r07` — agent docs match the gate and packages, task files moved
out of git per the owner rule, ADR 0008 (VK Bridge dependency, browser fallback exemption), the
canonical `docs/api.md` with a coverage guard test, relative doc links, fixed `#_9-…` site
anchors, mermaid rendering on the site (through `vitepress-plugin-mermaid`, replaced on 2026-12-21),
and mapping known-gaps refreshed with dates. Done: `r08` —
pure state updaters and a `catch` around report collection in the playground, an accessible
fallback dialog (dialog role, Escape, focus), dead code removed, capability marks typed, e2e now
covers theme CSS variables, storage rows, the back-button fallback and the fallback dialog
(17 e2e total). All eight audit-hardening tasks (`r01`–`r08`) are implemented and green.

## 2026-12-16: GitHub Pages docs + playground

Done: VitePress docs and the playground are published on GitHub Pages at
https://macrox-pro.github.io/unibridge/. Deploy Pages workflow is on `main`.

## 2026-12-15: Joint release 0.3.0 — published

Done: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue` and
`@unibridge/signed-payload` `0.3.0` on npm with provenance.

## 2026-12-15: Optional host theme colors + CSS bindings

Done: `theme.colors()` with a Telegram `themeParams` slot map. `syncThemeCss` /
`resolveThemeCssNames` plus React/Vue `useThemeColors`.

## 2026-12-14: Telegram cloudStorage empty value = absent

Done: Telegram `CloudStorage.getItem` `""` is treated as absent, same as VK.

## 2026-12-14: Joint release 0.2.0 — published

Done: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue` and
`@unibridge/signed-payload` `0.2.0` on npm.

## 2026-12-14: @unibridge/signed-payload package

Done: signed-payload verification recipes live in `packages/signed-payload`.

## 2026-12-14: mock host + Playwright e2e

Done: `@unibridge/core/mock` and Playwright suites are part of `yarn verify`.

## 2026-12-14: @unibridge/vue package

Done: `@unibridge/vue` with React parity.

## 2026-12-14: First CI release 0.1.1 — published

Done: `@unibridge/core` and `@unibridge/react` `0.1.1` published from CI with
provenance.

## 2026-12-14: Release automation (tag → npm)

Done: tag `v*.*.*` publishes the public packages with provenance.

## 2026-12-14: Host controls & React fallback providers

Done: `createControls(bridge)` and React control slots / fallbacks. Public naming
is `controls`.

## 2026-12-14: FeatureMap.safeArea

Done: layered safe-area on Telegram and VK/OK iOS, CSS sync, React `useSafeArea`.

## 2026-12-14: FeatureMap.location

Done: `location.get()` on Telegram, VK, and browser. Absent on OK host and MAX.

## 2026-12-14: Host chrome & fallback providers architecture (ADR 0007)

Done: ADR 0007 and `docs/architecture/fallback-providers.md`.

## 2026-12-14: FeatureMap.share

Done: `share` on MAX mobile and VK/OK. Absent on Telegram and browser.

## 2026-12-14: signedPayload recipes

Done: backend verification recipes in `docs/platforms/signed-payload.md` and ADR 0006.

## 2026-12-14: manual client verification

Done: playground console and `docs/platforms/manual-verification.md`. Real-client
runs remain a human checklist.

## 2026-12-14: OK is a VK host, not a platform

Done: OK launches stay `platform: 'vk'` with `launch.extras.vk.client` `'ok'` or `'vk'`.

## 2026-12-13: universal contract slice

Done: storage split, platform options, dialog/qr, `launch.extras`, `nativeOf`,
and the method docs / mapping / ADR 0005.

## 2026-12-13: foundation

Done: Yarn 4 monorepo, `@unibridge/core` with Telegram/VK/MAX/browser adapters,
`@unibridge/react`, playground builds, and `yarn verify`.
