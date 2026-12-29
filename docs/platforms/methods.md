# Method access levels

A mini-app reaches the host in exactly one of three ways. Prefer the first that fits.

1. **universal** — `bridge.feature(name)` / `bridge.require(name)`. Same arguments and result
   on every platform that exposes the feature. Absent features are `undefined`.
2. **platform options** — optional second argument keyed by platform id
   (`{ telegram: { … } }`, `{ max: { … } }`). Other adapters ignore foreign keys. Options never
   change the result type.
3. **nativeOf** — `bridge.nativeOf('telegram' | 'vk' | 'max' | 'browser')` for methods that
   exist on one platform only. Throws `platform_unavailable` when the connected platform differs.

Methods marked **not wrapped** stay off the universal surface on purpose (wrong semantics, UI
host controls owned by the host, or not yet scheduled). Call them through `nativeOf` if the host exposes
them, or wait for a later feature task.

Inventories:

- [telegram.md](telegram.md)
- [max.md](max.md)
- [vk.md](vk.md) (OK is the same bridge; `launch.extras.vk.client === 'ok'`)

Cross-platform matrix: [mapping.md](mapping.md).

## Layout signals and deferred surfaces

- `viewport` is universal: `get()` / `subscribe()` exposes a `{ width, height }` CSS-pixel
  snapshot (or `undefined` until a valid pair exists). Framework bindings add a
  provider/plugin override and browser fallback per axis; no consumer detects the platform.
- Keyboard visibility stays off the universal surface: no portable host contract is documented
  for this slice, so there is no keyboard `FeatureMap` entry.
- Telegram-only viewport state (`viewportStableHeight`, `isExpanded`, `isStateStable`),
  keyboard commands (`hideKeyboard`) and Bot API 8.0+ fullscreen state/transitions stay on
  `nativeOf`; see [telegram.md](telegram.md) and ADR 0009
  (`docs/decisions/0009-fullscreen-host-shell.md`).
