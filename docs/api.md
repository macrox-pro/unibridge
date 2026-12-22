# API reference

Canonical reference for the public API. When code and these pages disagree, fix the code or
the matching page in the same change. `packages/core/src/docs-coverage.test.ts` fails when a
value export of `@unibridge/core` is missing from this set, and when selected public
signatures drift from the implementation.

| Page                                      | What it covers                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------- |
| [Core](./api/core.md)                     | `createBridge`, `Bridge`, launch data, errors, controls, helpers, Vite plugin, mock |
| [Features](./api/features.md)             | One section per `FeatureMap` entry, with a playground link                          |
| [React](./api/react.md)                   | `@unibridge/react` provider, hooks, and `<ControlSlot>`                             |
| [Vue](./api/vue.md)                       | `@unibridge/vue` plugin, provider, composables, and `<ControlSlot>`                 |
| [Signed payload](./api/signed-payload.md) | `verifySignedPayload` for backend checks                                            |

Per-host availability: [platforms/mapping](./platforms/mapping.md). Try a feature in the
[playground](https://macrox-pro.github.io/unibridge/playground/).
