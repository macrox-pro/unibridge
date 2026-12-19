# PROGRESS

Important project milestones only. Newest first.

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
