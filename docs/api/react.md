# React API

`@unibridge/react` wraps the core stores. Setup snippets: [Quick start](../index.md#quick-start).
Core types: [Core](./core.md) and [Features](./features.md).

## `UnibridgeProvider`

Props: `bridge?` (read once; a changed identity throws `invalid_argument`), `options?`
(`createBridge`), `autoConnect?`, `safeArea?` (`{ insets?, cssVars? }`), `theme?`
(`{ cssVars? }`), `controls?`, `fallbacks?`. The provider disposes a bridge it created on
unmount; an app-owned bridge is left connected.

## Hooks

`useBridge`, `useBridgeState`, `useLaunch`, `useFeature(name)`, `useColorScheme`,
`useThemeColors` (value-stable snapshot), `useSafeArea`, `useBackButton(handler, enabled?)`,
`useMainButton(config | null)`, `useSecondaryButton(config | null)`, `useDialog`,
`useControl(name)`.

## `<ControlSlot>`

`<ControlSlot name render>` registers during the commit phase and renders `null` outside
`fallback` mode; a mounted slot suppresses the provider's duplicate fallback.
