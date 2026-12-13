# PROGRESS

Session handoff log. Newest entry first. Update before ending a session.

## 2026-12-13: foundation

Done:

- Yarn 4.19 monorepo with `node_modules` linker; Vite 8.4, TypeScript 7.0, Vitest 5.1, React 19.3.
- `@unibridge/core`: bridge, detection, Telegram/MAX/VK/OK/browser adapters, `unibridge()` Vite plugin.
- `@unibridge/react`: `UnibridgeProvider`, `useBridge`, `useBridgeState`, `useLaunch`, `useFeature`, `useColorScheme`, `useBackButton`.
- Playground builds `all`, `telegram`, `vk`, `ok`, `max`; `check:bundles` proves isolation.
- `yarn verify` is green (33 tests).

Not verified:

- Behavior inside real Telegram, VK, OK and MAX clients.
- Playground in a real browser UI (only the dev server response and React tests were checked).
- MAX `requestContact` and `DeviceStorage.getItem` response shapes follow the SDK source and public docs; confirm on a device.

Next: see `docs/plans/ROADMAP.md`.
