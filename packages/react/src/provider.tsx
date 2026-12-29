import { createBridge, createControls, syncSafeAreaCss, syncThemeCss, UnibridgeError } from '@unibridge/core'
import type {
  BackState,
  Bridge,
  ButtonState,
  Controls,
  ControlsOptions,
  CreateBridgeOptions,
  DialogState,
  Insets,
  ThemeCssOptions,
  ViewportSnapshot,
} from '@unibridge/core'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentType, ReactNode } from 'react'

import { BridgeContext, ControlsContext, SafeAreaInsetsContext, ViewportOverrideContext } from './context'

export interface ControlFallbacks {
  backButton?: ComponentType<BackState>
  mainButton?: ComponentType<ButtonState>
  secondaryButton?: ComponentType<ButtonState>
  dialog?: ComponentType<DialogState>
}

export interface UnibridgeSafeAreaOptions {
  /** Sync `--ub-safe-*` CSS custom properties onto `document.documentElement`. Default `false`. */
  cssVars?: boolean
  /** Partial inset overrides applied by `useSafeArea` and `syncSafeAreaCss`. */
  insets?: Partial<Insets>
}

export interface UnibridgeThemeOptions {
  /**
   * Sync host theme colors as CSS custom properties. `true` uses `--ub-theme-*`.
   * Pass an object for a custom prefix, per-slot names, or per-platform overrides.
   */
  cssVars?: boolean | ThemeCssOptions
}

export interface UnibridgeProviderProps {
  /** Ready-made bridge. Takes precedence over `options`. */
  bridge?: Bridge
  /** Options for the bridge the provider creates itself (read once, on mount). */
  options?: CreateBridgeOptions
  /** Start connecting on mount. Default `true`. */
  autoConnect?: boolean
  /** Layered safe-area options (overrides + optional CSS custom properties). */
  safeArea?: UnibridgeSafeAreaOptions
  /** Per-dimension viewport overrides for `useViewport`; host and browser data fill missing axes. */
  viewport?: Partial<ViewportSnapshot>
  /** Optional host theme color → CSS custom property binding. */
  theme?: UnibridgeThemeOptions
  /** Options forwarded to `createControls(bridge, controls)`. */
  controls?: ControlsOptions
  /** Visual fallback components rendered when a control is in `'fallback'` mode. */
  fallbacks?: ControlFallbacks
  children?: ReactNode
}

function useControlOutlet<K extends 'backButton' | 'mainButton' | 'secondaryButton' | 'dialog'>(
  controls: Controls,
  name: K,
) {
  const cacheRef = useRef<{ state: ReturnType<Controls[K]['getSnapshot']>; hasSlot: boolean } | undefined>(undefined)
  return useSyncExternalStore(
    controls[name].subscribe,
    () => {
      const state = controls[name].getSnapshot() as ReturnType<Controls[K]['getSnapshot']>
      const hasSlot = controls[name].hasActiveSlot()
      const cached = cacheRef.current
      if (cached && cached.state === state && cached.hasSlot === hasSlot) return cached
      const next = { state, hasSlot }
      cacheRef.current = next
      return next
    },
    () => {
      const state = controls[name].getSnapshot() as ReturnType<Controls[K]['getSnapshot']>
      const hasSlot = controls[name].hasActiveSlot()
      const cached = cacheRef.current
      if (cached && cached.state === state && cached.hasSlot === hasSlot) return cached
      const next = { state, hasSlot }
      cacheRef.current = next
      return next
    },
  )
}

function ProviderFallbackOutlet({ controls, fallbacks }: { controls: Controls; fallbacks: ControlFallbacks }) {
  const back = useControlOutlet(controls, 'backButton')
  const main = useControlOutlet(controls, 'mainButton')
  const secondary = useControlOutlet(controls, 'secondaryButton')
  const dialog = useControlOutlet(controls, 'dialog')

  useEffect(() => {
    if (!fallbacks.dialog) return undefined
    return controls.dialog.registerRenderer()
  }, [controls, fallbacks.dialog])

  const nodes: ReactNode[] = []

  if (fallbacks.backButton && back.state.mode === 'fallback' && back.state.visible && !back.hasSlot) {
    const Back = fallbacks.backButton
    nodes.push(<Back key="backButton" {...back.state} />)
  }
  if (fallbacks.mainButton && main.state.mode === 'fallback' && main.state.visible && !main.hasSlot) {
    const Main = fallbacks.mainButton
    nodes.push(<Main key="mainButton" {...main.state} />)
  }
  if (
    fallbacks.secondaryButton &&
    secondary.state.mode === 'fallback' &&
    secondary.state.visible &&
    !secondary.hasSlot
  ) {
    const Secondary = fallbacks.secondaryButton
    nodes.push(<Secondary key="secondaryButton" {...secondary.state} />)
  }
  if (fallbacks.dialog && dialog.state.mode === 'fallback' && dialog.state.current !== null && !dialog.hasSlot) {
    const Dialog = fallbacks.dialog
    nodes.push(<Dialog key="dialog" {...dialog.state} />)
  }

  return <>{nodes}</>
}

export function UnibridgeProvider({
  bridge,
  options,
  autoConnect = true,
  safeArea,
  viewport,
  theme,
  controls: controlsOptions,
  fallbacks,
  children,
}: UnibridgeProviderProps) {
  // `options` and the bridge the provider owns are read once on mount. The `bridge` prop
  // cannot change identity afterwards: controls stay bound to the first bridge.
  const [created] = useState(() => (bridge ? undefined : createBridge(options)))
  const instance = bridge ?? created
  if (!instance) throw new Error('UnibridgeProvider needs a `bridge` prop from the first render onward')
  const [controls] = useState(() => createControls(instance, controlsOptions))
  // The first bridge is the only one controls and the context ever see.
  const [firstInstance] = useState(instance)
  if (bridge !== undefined && bridge !== firstInstance) {
    throw new UnibridgeError(
      'invalid_argument',
      'The `bridge` prop changed identity after mount; controls and context stay bound to the first bridge',
    )
  }

  useEffect(() => {
    if (autoConnect)
      instance.connect().catch(() => {
        // The failure is exposed through `useBridgeState().error`.
      })
  }, [instance, autoConnect])

  // The provider disposes only the bridge it created; an app-owned bridge is never released.
  useEffect(() => () => created?.dispose(), [created])

  useEffect(() => {
    if (!safeArea?.cssVars) return undefined
    return syncSafeAreaCss(instance, document.documentElement, safeArea.insets)
  }, [instance, safeArea?.cssVars, safeArea?.insets])

  useEffect(() => {
    if (!theme?.cssVars) return undefined
    return syncThemeCss(instance, document.documentElement, theme.cssVars)
  }, [instance, theme?.cssVars])

  // StrictMode-safe: detach only unsubscribes the bridge; stacks and dialog queues survive remount.
  useEffect(() => {
    controls.attach()
    return () => controls.detach()
  }, [controls])

  return (
    <BridgeContext value={instance}>
      <ControlsContext value={controls}>
        <SafeAreaInsetsContext value={safeArea?.insets}>
          <ViewportOverrideContext value={viewport}>
            {children}
            {fallbacks ? <ProviderFallbackOutlet controls={controls} fallbacks={fallbacks} /> : null}
          </ViewportOverrideContext>
        </SafeAreaInsetsContext>
      </ControlsContext>
    </BridgeContext>
  )
}
