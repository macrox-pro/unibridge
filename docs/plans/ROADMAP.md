# Roadmap

Ordered backlog. The human reorders; the planner turns the top item into a task file.

## Done (v0 foundation)

- Monorepo: Yarn 4 + node_modules, Vite 8, TypeScript 7, Vitest, oxlint.
- Core: types, bridge, detection, adapters for Telegram, MAX, VK, OK, browser fallback.
- Vite plugin and five playground build variants with bundle check.
- React: provider and hooks.

## Next

1. Verify adapters inside real clients (Telegram, VK, OK, MAX) and record deviations in `docs/platforms/mapping.md`.
2. Backend helpers: documented recipes (later a package) to verify `signedPayload` for each platform.
3. Feature growth, one cross-platform concept at a time: share, popups/alerts, safe-area insets, main/secondary button, payments, scan QR, geolocation.
4. `@unibridge/vue` on the same core contract.
5. Dev-mode mock host: simulate each platform in a plain browser.
6. Release automation: changesets, provenance publishing.
7. Replace the browser-less manual checks with an end-to-end test (Playwright) over the playground variants.

## Later

- Docs site, examples per platform, size budget gate per variant.
