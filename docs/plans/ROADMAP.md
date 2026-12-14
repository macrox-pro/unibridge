# Roadmap

Ordered backlog. The human reorders; the planner turns the top item into a task file.

## Done (v0 foundation)

- Monorepo: Yarn 4 + node_modules, Vite 8, TypeScript 7, Vitest, oxlint, prettier.
- Core: types, bridge, detection, adapters for Telegram, MAX, VK (OK is the same bridge), browser fallback.
- Vite plugin and five playground build variants with bundle check.
- React: provider and hooks.

## Done (universal contract slice)

- Split `storage` / `cloudStorage` / `secureStorage` with `createStorage` validation.
- Platform options (`telegram.tryInstantView`, `max.disableVibrationFallback`, `max.fileSelect`).
- `launch.extras`, typed `nativeOf`, `dialog`, `qr`.
- Per-platform method docs and ADR 0005.

## Done (signedPayload recipes)

- Documented backend verification for `telegram-init-data`, `max-init-data`, `vk-launch-params`.
- Executable example in `examples/verify-signed-payload/` (not a core export; package later).

## Next

1. Feature growth, one cross-platform concept at a time: share, safe-area insets, main/secondary button, payments, geolocation.
2. `@unibridge/vue` on the same core contract.
3. Dev-mode mock host: simulate each platform in a plain browser.
4. Release automation: changesets, provenance publishing.
5. Replace the browser-less manual checks with an end-to-end test (Playwright) over the playground variants.
6. Published package to verify `signedPayload` (lifted from the example).

## Later

- Human checklist in real clients (deferred). Playground console and `docs/platforms/manual-verification.md` are already on main.
- Docs site, examples per platform, size budget gate per variant.
