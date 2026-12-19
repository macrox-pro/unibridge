# PROGRESS

Session handoff log. Newest entry first. Update before ending a session.

## 2026-12-19: Half-size Session user ID

Done: the copyable user id in the Session plaque uses `text-[6px]`, half of the
previous 12px. Username extras stay `text-xs` (12px) and the display name stays
`text-sm` (14px). Avatar, copy, and the plaque inside Session are unchanged.
Gate: `yarn verify` exit 0. E2e: `mock=telegram copies the launch user id`.

## 2026-12-19: Smaller Session user ID

Done: the copyable user id in the Session plaque uses `text-xs`, the same size as
the `@username` extras line. The display name stays `text-sm`. Avatar, copy, and
the plaque inside Session are unchanged. DEV `?mock=telegram` includes username
`mockuser` so the extras line can be checked. Gate: `yarn verify` exit 0.

## 2026-12-19: Session user plaque

Done: the playground shows launch.user inside the Session card as a plaque —
avatar, copyable user id, full name under the id. The separate USER card is gone.
No photo uses a placeholder avatar. Plain browser: no invented user, empty state
inside Session. Connecting spinner and error screen unchanged.
Gate: `yarn verify` exit 0. E2e: `plain browser has no mini-app user`,
`mock=telegram copies the launch user id`.

## 2026-12-19: Playground launch user data

Done: after `ready`, the playground shows `launch.user` fields that the connected
platform actually returned (`id`, `firstName`, `lastName`, `username`, `languageCode`,
`photoUrl`). The user id is prominent with Copy ID. Missing id: "This platform does
not expose a user id." Plain browser: no mini-app user. Connecting spinner and error
screen unchanged. No invented fields. Gate: `yarn verify` exit 0. E2e:
`plain browser has no mini-app user`, `mock=telegram copies the launch user id`.

## 2026-12-19: Playground Telegram check bot

Done: user-facing docs link `https://t.me/unibridge_playground_bot` next to Playground
on Introduction, Packages, and Manual verification (Telegram open). The label says the
bot opens the playground for a check. Gate: `yarn verify` exit 0; `yarn pages:build` exit 0.

## 2026-12-19: Vite plugin quick start

Done: Introduction Quick start now shows install, a complete `vite.config.ts` with
`unibridge()`, and how to keep one platform or all. Packages links to that start path
and shows the default `unibridge()` config. How it works links to Quick start.
Gate: `yarn verify` exit 0; `yarn pages:build` exit 0.

## 2026-12-19: Host controls docs title

Done: published docs rename “Host chrome and fallbacks” to “Host controls and
fallbacks” (sidebar, headings, user-facing copy). URL `/architecture/fallback-providers`
unchanged. Code APIs unchanged. Gate: `yarn verify` exit 0; `yarn pages:build` exit 0.

## 2026-12-19: Playground connecting spinner

Done: while `useBridgeState().status` is `idle` or `connecting`, the playground
shows a spinner and "Connecting to the bridge…" instead of the console. `ready` shows
the existing UI; `error` shows `state.error` code and message. React `useBridgeState()`
already exposes this; no `@unibridge/react` change. Docs site untouched.
DEV `?mock=fail` forces `platform_not_detected` so the error screen can be checked.
Gate: `yarn verify` exit 0. E2e: `shows a connecting spinner and hides the console until the bridge is ready`,
`mock=fail shows the connection error instead of the console`.

## 2026-12-19: Single-platform build docs

Done: consumer recipe on Packages for one-host Vite builds (`platforms`,
`UNIBRIDGE_PLATFORMS`, `--mode`), dropped mini-app adapters, VK includes OK, browser
adapter stays in the bundle (`fallback: false` is runtime only), Telegram-only does not
detect VK/MAX. How it works links to that recipe. Gate: `yarn verify` exit 0;
`yarn pages:build` exit 0.

## 2026-12-19: Playground title UNIBRIDGE PLAYGROUND

Done: visible playground title is `UNIBRIDGE PLAYGROUND` (PLAYGROUND all caps).
UNI 700; BRIDGE and PLAYGROUND 200 on docs and playground. Document title, OG/Twitter,
and PWA `name` match. Docs nav stays `Playground`. Path `/playground/` and package names unchanged.
Gate: `yarn verify` exit 0; `yarn pages:build` exit 0. Built preview: `document.fonts.check('200 16px Inter')` true;
canvas `BRIDGE` width at 200 differs from 300 and 400.

## 2026-12-16: Docs logo + IA refactor

In progress: VitePress had no `logo` / favicon (`/unibridge/favicon.ico` 404). Copy project
icons into `docs/public`, set `themeConfig.logo` + `head` (base-aware). Restructure nav/sidebar
like telegram-mini-apps docs patterns: Start here / Guide / Packages / Platforms / Reference.

## 2026-12-16: Pages playground icon base + docs Playground link

Done: header logo used absolute `/icon-128.png` (404 on project Pages). Switched to
`import.meta.env.BASE_URL`; favicon links use `%BASE_URL%`. Docs home/nav/sidebar: Playground
entry. Merged as #36.

## 2026-12-16: GitHub Pages docs + playground — merged

Done: PR https://github.com/macrox-pro/unibridge/pull/34 merged to `main` (CI green). VitePress
docs + playground Pages artifact, Deploy Pages workflow, README/Tuna distinction, release docs
for human enablement. ROADMAP moved to Done (examples / size budget stay in Later).
Next: human enables Settings → Pages → Source = GitHub Actions; first green Deploy Pages run
proves https://macrox-pro.github.io/unibridge/.

## 2026-12-15: Playground uses npm `cn` for class merging

Done: Replaced local `clsx` + `tailwind-merge` helper with [`cn`](https://www.npmjs.com/package/cn)
(`shadcn-ui/cn`). Imports are `from 'cn'`; removed `src/lib/cn.ts`.

## 2026-12-15: Joint release 0.3.0 — published

Done: Version lock `0.2.0` → `0.3.0` on core / react / vue / signed-payload. Tag `v0.3.0`
pushed. Release run https://github.com/macrox-pro/unibridge/actions/runs/49399293520 failed on
attempt 1 at Publish packages: Sigstore Rekor `error fetching tlog entry` while generating
provenance for `@unibridge/core` (after green verify; nothing published). Re-running the
failed job (attempt 2, no retag, provenance left enabled) succeeded. npm `latest` is `0.3.0`
for `@unibridge/core`, `@unibridge/react`, `@unibridge/vue` and `@unibridge/signed-payload`
(checked with `npm view`).
Next: none for the release. If Rekor flakes again, re-run the failed job (docs/release.md).

## 2026-12-15: Playground hide cross-platform option actions

Done: Actions shows `tryInstantView` only on Telegram and `Haptic impact (MAX fallback)` only on
MAX. Human-check rows for those options follow the same host gate. Manual-verification note.
Toggle **backButton** / **mainButton** (both off by default) so Telegram keeps ✕ and no Main
until toggled; report `controls.back` + Host controls badges.

## 2026-12-15: Optional host theme colors + CSS bindings

Done: `theme.colors()` with Telegram `themeParams` slot map; VK/MAX/browser/mock return
`undefined`. `syncThemeCss` / `resolveThemeCssNames` with prefix, per-slot, and per-platform
overrides. React/Vue `useThemeColors` + `theme={{ cssVars }}`. Playground colors card when slots
exist (`?mock=telegram` includes a sample palette).

## 2026-12-14: Playground storage feedback + copy alert

Done: Storage rows show last action (Set wrote / Get read / Remove) and value as string or
`undefined`. Successful Copy report (and Collect auto-copy) shows
`dialog.alert('Report copied to the clipboard')`. One **QR scan** button (host defaults; dropped
MAX camera-only duplicate and `qr.scan.cameraOnly` human check).

## 2026-12-14: Telegram cloudStorage empty value = absent

Done: Telegram `CloudStorage.getItem` returns `""` for a missing key. Set
`emptyValueIsAbsent: true` on Telegram cloudStorage (same as VK). Fixes playground
`cloudStorage.roundTrip` afterRemove mismatch. Test + mapping/telegram docs.

## 2026-12-14: Playground Copy report (clipboard, no download)

Done: Replaced Download JSON with **Copy report**. Collect / Refresh still auto-copy the JSON.
Mobile sticky bar: first pass **Collect report**; after that **Refresh report** + **Copy report**.
Removed unused `download.ts`. Docs: playground README + manual-verification.

## 2026-12-14: Playground Tailwind v4.3 + Vite PWA + report refactor

Done: `@tailwindcss/vite` + `vite-plugin-pwa` + `clsx`/`tailwind-merge` in `apps/playground` only;
kebab-case UI (`components/`, `hooks/`, `lib/report/*`); `safeArea.cssVars`; mobile sticky Collect +
md two-column; e2e manifest MIME/200 check; docs updated. UX follow-up: independent column stacks
(no shared row holes); Verification report is a full-width strip under the console.

## 2026-12-14: Playground verification report

Done: **Collect report** in the playground writes a local JSON (clipboard + download) with the
session snapshot, safe API probes (`probed`), and `needs-human` rows. Nothing is uploaded.
Tests: `apps/playground/src/report.test.ts`, e2e `mock=telegram collect report probes storage and leaves location for a person`.

## 2026-12-14: Document Tuna tunnels + Vite PWA for manual / PWA targets

Done: Tuna HTTPS tunnel recipe in `manual-verification.md` + playground README. Clarified PWA
support vs packaging: unibridge = `browser` + fallbacks + CSS safe-area; installable SW/manifest
via [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) in the app Vite config
(`fallback-providers.md` §9 + browser/PWA checklist).

## 2026-12-14: Joint release 0.2.0 — published

Done: Tag `v0.2.0` → Release
https://github.com/macrox-pro/unibridge/actions/runs/49322958226 (success). npm `latest` is
`0.2.0` for `@unibridge/core`, `react`, `vue`, and `signed-payload` (CI publish, Trusted
Publisher). Next: pick from ROADMAP Later.

## 2026-12-14: Delete finished task files after validation

Done: Rule in `docs/agents/workflow.md` / `AGENTS.md` / task template — after a plan is
implemented, verified, and merged/accepted, delete `docs/plans/tasks/<id>-*.md`. Removed
`V01-vue-package.md`, `M01-mock-e2e.md`, `P01-signed-payload.md` (PR #17 already merged).

## 2026-12-14: @unibridge/signed-payload package

Done: Lifted example into `packages/signed-payload` (zero runtime deps, `tsc` build); removed
`examples/verify-signed-payload` and `typecheck:examples`; wired build/release/docs/ROADMAP.
Gate: `yarn verify` exit 0. Human: Trusted Publisher for `@unibridge/vue` +
`@unibridge/signed-payload` before the next joint tag.

## 2026-12-14: mock host + Playwright e2e

Done: `@unibridge/core/mock` via `createBridge`; playground `?mock=` under DEV; Playwright built +
mock suites in `yarn verify`; Chromium install in CI/Release. Gate: `yarn verify` exit 0.

## 2026-12-14: @unibridge/vue package

Done: `@unibridge/vue` parity with React (plugin, provider, composables, ControlSlot, tests),
wired into build/release/docs. Gate: `yarn verify` exit 0.

## 2026-12-14: First CI release 0.1.1 — published

Done: Tag `v0.1.1` → Release
https://github.com/macrox-pro/unibridge/actions/runs/49309660623 (attempt 2 success after
Trusted Publisher fix). npm `latest` is `@unibridge/core@0.1.1` and `@unibridge/react@0.1.1`
with SLSA provenance attestations. `0.1.0` remains the earlier manual publish (no `v0.1.0`
tag). Gate: npm versions + provenance URLs present.

## 2026-12-14: Trusted Publisher docs vs Release 403

Done: Cross-checked npm Trusted Publishers docs against the first failed `v0.1.1` attempt
(`YN0035` OIDC 403). Updated `docs/release.md` (Allowed actions / 2-day expiry) +
`package-manager-cache: false` on Release. Gate: docs/workflow only; fixed by human
Trusted Publisher config, then re-run.

## 2026-12-14: GitHub Actions on Node 24 runtimes

Done: Bumped `actions/checkout` and `actions/setup-node` from `@v4` to `@v7` in `ci.yml` and
`release.yml` so action JS runs on Node 24 (Node 20 deprecation on runners). Project Node stays
22 via `node-version`. Gate: workflow YAML only (no `yarn verify` change).

## 2026-12-14: Release automation (tag → npm)

Done: CI workflow; Release on `v*.*.*` tags publishing `@unibridge/core` + `@unibridge/react`
with provenance; `publishConfig` / repository metadata; `docs/release.md`. Gate: `yarn verify`
exit 0. Human still configures npm Trusted Publisher and/or `NPM_TOKEN` secret.

## 2026-12-14: READMEs

Done: root `README.md` plus per-package READMEs for `@unibridge/core`, `@unibridge/react` and the playground. Gate: `yarn verify` exit 0.

## 2026-12-14: Host controls & React fallback providers (slice 2)

Done: `createControls(bridge)` with LIFO button/back controllers and FIFO dialog; Telegram
`MainButton`/`SecondaryButton` drivers on `AdapterSession.drivers`; React `ControlsContext`,
`<ControlSlot>`, `useControl` / `useMainButton` / `useSecondaryButton` / `useDialog`, upgraded
`useBackButton`, provider `fallbacks`+`controls`; playground demos; docs (ADR 0007, fallback-
providers, telegram, mapping, ARCHITECTURE, ROADMAP, manual-verification). Locked public naming
is `controls` (not chrome). Gate: `yarn format && yarn verify` exit 0.

## 2026-12-14: S00–S19 FeatureMap.safeArea

Done: Planning rule in `AGENTS.md`; `safeArea` on Telegram (>= 8.0) and VK/OK iOS; `resolveSafeArea` + `syncSafeAreaCss` + React `useSafeArea` / provider `safeArea`; docs + playground. Gate: `yarn verify` exit 0. ROADMAP next = host chrome controllers.

## 2026-12-14: Codebase refactoring pass

Done: Extracted shared core helpers (`toLocation`, `normalizeShare`, `ensureSdk`, `mapWebAppUser`, `readChatExtras`, `wrapBackButton`, `readSession`/`writeSession`); replaced deprecated `unescape()` fallback in `storage.ts`; fixed VK theme listener cleanup on `dispose()`, Telegram `LocationManager.init` sync-throw recovery, and React `useBackButton` inline-handler re-render flicker; split `adapters.test.ts` per platform and made playground `FEATURE_NAMES` compile-time exhaustive. Gate: `yarn verify` exit 0.

## 2026-12-14: G01–G14 FeatureMap.location

Done: `location.get()` on Telegram `LocationManager` (>= 8.0), VK `VKWebAppGetGeodata`, browser `navigator.geolocation`; absent on OK host and MAX; docs + playground; ROADMAP next = safeArea. Gate: `yarn verify` exit 0.

## 2026-12-14: Host chrome & fallback providers architecture (ADR 0007)

Done: Researched cross-framework fallback patterns (React, Vue, PWA); added `docs/decisions/0007-host-chrome-and-fallback-providers.md` and `docs/architecture/fallback-providers.md`; documented VK `insets` / `VKWebAppUpdateInsets` and Telegram `safeAreaInset` / `contentSafeAreaInset` in platform inventories; updated `docs/plans/ROADMAP.md` (safe-area + host chrome headless controllers & fallback providers + Vue parity) and `ARCHITECTURE.md`. Gate: `yarn verify` exit 0.

## 2026-12-14: F01–F14 FeatureMap.share (link/text)

Done: `share` on MAX mobile (`shareContent`) and VK/OK (`VKWebAppShare`); Telegram/browser absent; docs + playground; ROADMAP next = geolocation. Gate: `yarn verify` exit 0.

## 2026-12-14: S01–S14 signedPayload recipes

Done: `examples/verify-signed-payload/` + `docs/platforms/signed-payload.md` + ADR 0006; links in mapping/AGENTS/ARCHITECTURE/CONCEPTION; ROADMAP item moved to Done. Gate: `yarn verify` exit 0. Core has no verify export.

## 2026-12-14: defer real-client checklist

Human runs of `docs/platforms/manual-verification.md` are deferred. Next roadmap item is `signedPayload` verification recipes.

## 2026-12-14: M01–M16 manual client verification (playground + doc)

Done: playground console (Session, full FeatureMap, Actions, Result log); `docs/platforms/manual-verification.md`; links in AGENTS/mapping/ROADMAP. Gate: `yarn verify` exit 0. Human host runs deferred (see entry above).

## 2026-12-14: OK is a VK host, not a platform

Done:

- Removed platform id `ok`, the OK Vite flag, and the playground `ok` build.
- An OK launch (`vk_client=ok` or `vk_platform` ending `_ok`) stays `platform: 'vk'`.
- `launch.extras.vk.client` is `'ok'` or `'vk'`.
- On an OK host: no `cloudStorage`, no `phone`, system theme, haptics on iOS only.

## 2026-12-13: universal contract slice (P01–P36)

Done:

- `invalid_argument`, `createStorage`, split `storage` / `cloudStorage` / `secureStorage`.
- Platform options for Telegram Instant View and MAX haptics/QR gallery.
- Telegram CloudStorage + SecureStorage, startParam hash fallback, dialog, qr.
- MAX SecureStorage + haptic fallback option + qr.
- VK/OK cloudStorage + qr via OpenCodeReader; `launch.extras`; `nativeOf`.
- React `useFeature('cloudStorage')` covered; hooks.ts unchanged.
- Method docs, repaired mapping.md, ADR 0005.
- `yarn verify` green (64 tests).

Not verified:

- Behavior inside real Telegram, VK, OK and MAX clients.

Next: see `docs/plans/ROADMAP.md` (real-client verification).

## 2026-12-13: foundation

Done:

- Yarn 4.19 monorepo with `node_modules` linker; Vite 8.4, TypeScript 7.0, Vitest 5.1, React 19.3.
- `@unibridge/core`: bridge, detection, Telegram/MAX/VK/OK/browser adapters, `unibridge()` Vite plugin.
- `@unibridge/react`: `UnibridgeProvider`, `useBridge`, `useBridgeState`, `useLaunch`, `useFeature`, `useColorScheme`, `useBackButton`.
- Playground builds `all`, `telegram`, `vk`, `ok`, `max`; `check:bundles` proves isolation.
- `yarn verify` is green (33 tests at foundation).
