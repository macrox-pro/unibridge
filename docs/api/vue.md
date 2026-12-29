# Vue API

`@unibridge/vue` wraps the same core stores as React. Setup snippets:
[Quick start](../index.md#quick-start). Install from
[`@unibridge/vue`](https://www.npmjs.com/package/@unibridge/vue).

## `createUnibridge(options)`

Plugin. Skips auto-connect during SSR and disposes owned state on app unmount. Options include
`bridge?`, `options?`, `autoConnect?`, `safeArea?`, `viewport?` (per-dimension override for
`useViewport`), `theme?`, `controls?`.

## `<UnibridgeProvider>`

Props: `bridge?`, `options?`, `autoConnect?`, `safeArea?`, `viewport?`, `theme?`, `controls?`,
`fallbacks?`. Scoped slots: `#backButton`, `#mainButton`, `#secondaryButton`, `#dialog`.

Vue reads `bridge` once in `setup` and keeps that instance. A later identity change does not throw;
React throws `invalid_argument` in the same situation. Keep the Vue `bridge` prop stable after
the first render.

## Composables

`useBridge`, `useBridgeState`, `useLaunch`, `useFeature`, `useColorScheme`, `useThemeColors`,
`useSafeArea`, `useViewport`, `useBackButton(handler, enabled?)`, `useMainButton(config)`,
`useSecondaryButton(config)`, `useDialog`, `useControl(name)`, plus `<ControlSlot name>`.

`useViewport` returns a readonly `shallowRef<ViewportSnapshot | undefined>` resolving
provider/plugin `viewport` override → host `viewport` feature → browser fallback per axis.
It stays value-stable for equal snapshots, defers browser fallback until mount for SSR parity,
and unsubscribes from the bridge and feature when the effect scope is disposed.
