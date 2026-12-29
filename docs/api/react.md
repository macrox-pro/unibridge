# React API

`@unibridge/react` wraps the core stores. Setup snippets: [Quick start](../index.md#quick-start).
Core types: [Core](./core.md) and [Features](./features.md).

## `UnibridgeProvider`

Props: `bridge?` (read once; a changed identity throws `invalid_argument`), `options?`
(`createBridge`), `autoConnect?`, `safeArea?` (`{ insets?, cssVars? }`), `viewport?`
(per-dimension viewport override for `useViewport`), `theme?` (`{ cssVars? }`), `controls?`,
`fallbacks?`. The provider disposes a bridge it created on unmount; an app-owned bridge is
left connected.

## Hooks

`useBridge`, `useBridgeState`, `useLaunch`, `useFeature(name)`, `useColorScheme`,
`useThemeColors` (value-stable snapshot), `useSafeArea`, `useViewport`, `useBackButton(handler, enabled?)`,
`useMainButton(config | null)`, `useSecondaryButton(config | null)`, `useDialog`,
`useControl(name)`.

`useViewport` resolves provider `viewport` override → host `viewport` feature → browser
fallback per axis, returns `undefined` until both dimensions are valid, keeps value-stable
snapshots, and reads browser dimensions only after hydration so server rendering uses the
override alone. It subscribes to the bridge and feature and cleans both up on unmount.

## `<ControlSlot>`

`<ControlSlot name render>` registers during the commit phase and renders `null` outside
`fallback` mode; a mounted slot suppresses the provider's duplicate fallback.
