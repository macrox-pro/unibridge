# Vue API

`@unibridge/vue` wraps the same core stores as React. Setup snippets:
[Quick start](../index.md#quick-start). Install from
[`@unibridge/vue`](https://www.npmjs.com/package/@unibridge/vue).

## `createUnibridge(options)`

Plugin. Skips auto-connect during SSR and disposes owned state on app unmount.

## `<UnibridgeProvider>`

Props: `bridge?`, `options?`, `autoConnect?`, `safeArea?`, `theme?`, `controls?`,
`fallbacks?`. Scoped slots: `#backButton`, `#mainButton`, `#secondaryButton`, `#dialog`.

Vue reads `bridge` once in `setup` and keeps that instance. A later identity change does not throw;
React throws `invalid_argument` in the same situation. Keep the Vue `bridge` prop stable after
the first render.

## Composables

`useBridge`, `useBridgeState`, `useLaunch`, `useFeature`, `useColorScheme`, `useThemeColors`,
`useSafeArea`, `useBackButton(handler, enabled?)`, `useMainButton(config)`,
`useSecondaryButton(config)`, `useDialog`, `useControl(name)`, plus `<ControlSlot name>`.
