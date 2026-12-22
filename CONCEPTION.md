# CONCEPTION

## Problem

Mini-app platforms (Telegram, VK, MAX) offer similar capabilities through different,
incompatible bridges: different globals, launch-data formats, event models, and version
gates. Teams that ship one app to several platforms write and maintain an adapter layer
per platform, and they ship every platform's code to every user.

## Product

unibridge is a TypeScript library that gives an application one typed API over all
supported mini-app platforms and lets the build include only the platforms it needs.

- `@unibridge/core`: framework-free core. Universal types, platform detection, adapters,
  a state store, and a Vite plugin for single-platform builds.
- `@unibridge/react`: provider and hooks over the core state.
- `@unibridge/vue`: plugin, provider, and composables on the same core contract.
- `@unibridge/signed-payload`: Node-only verification of `launch.signedPayload` for backends.

Scope is the bridge and framework integration. Universal features today: lifecycle, links,
haptics, back button, closing confirmation, theme, storage, cloud storage, secure storage,
phone, dialog, QR, share, location, and safe area. Host controls (`mainButton`,
`secondaryButton`, and dialog/back-button fallbacks) sit beside `FeatureMap`. UI components
are out of scope.

## Principles

1. **Capability-based, not lowest-common-denominator.** Features that exist on only some
   platforms are `undefined` where absent. Code asks `bridge.feature('haptics')` instead of
   branching on the platform name.
2. **Escape hatch always available.** `bridge.native()` and `bridge.nativeOf(id)` return the
   raw SDK (`unknown` for the built-in platforms) so nobody is blocked by a missing
   abstraction.
3. **Pay only for what you ship.** All-in-one is the default. Setting a Vite mode (or an
   option) removes the other platforms from the bundle.
4. **Extensible.** A platform is a `PlatformDefinition` (`id`, `detect`, lazy `load`).
   Applications can add platforms and extend `FeatureMap` through module augmentation.
5. **Trust boundary is explicit.** Client-side user data is never trusted. The raw signed
   payload is exposed (`launch.signedPayload`) so a backend can verify it.
6. **Modern toolchain only.** Vite, TypeScript, React / Vue at current stable versions; ESM only.

## Non-goals

- UI kits, navigation frameworks, payment flows (until a cross-platform model is clear).
- Browser shipping of `@unibridge/signed-payload` (Node-only; backends must not pull client adapters).
- Support for non-Vite bundlers (the library output is plain ESM and may work elsewhere,
  but single-platform builds depend on the Vite plugin).

## How the project is developed

Development is run by AI agents under a human owner who sets tasks. The process uses three
ideas from agent-harness engineering:

- **Graph:** a task moves through explicit states with named roles (see `docs/agents/workflow.md`).
- **Harness:** `yarn verify` plus the rules in `AGENTS.md` bound what an agent can do and
  decide what "done" means.
- **Loop:** bounded retries, an external done-check, and human escalation (see `docs/agents/harness.md`).

Different models serve different roles: a strong reasoning model plans and reviews, a fast
coding model implements. Roles and model tiers are defined in `docs/agents/workflow.md`.

## Success criteria for v0

- Telegram, VK (including an OK host) and MAX launch data and the universal features work through one API.
- A playground app builds in four bundle-checked variants (`all`, `telegram`, `vk`, `max`) plus the Pages build; single-platform bundles contain no code of other mini-app platforms (checked by `yarn check:bundles`). The browser fallback adapter stays in those bundles.
- A custom platform can be added without changing the library.
- The React package exposes state through `useSyncExternalStore` with no tearing.
- The Vue package binds the same stores with `shallowRef` and `onScopeDispose`.
- `@unibridge/signed-payload` verifies `launch.signedPayload` on a Node backend.
- Host controls and application-owned fallbacks work on hosts without native chrome, including a standalone browser / PWA.
