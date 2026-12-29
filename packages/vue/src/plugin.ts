import { createBridge, createControls, syncSafeAreaCss, syncThemeCss } from '@unibridge/core'
import type {
  Bridge,
  ControlsOptions,
  CreateBridgeOptions,
  Insets,
  ThemeCssOptions,
  ViewportSnapshot,
} from '@unibridge/core'
import type { App, Plugin } from 'vue'

import { BRIDGE_KEY, CONTROLS_KEY, SAFE_AREA_INSETS_KEY, VIEWPORT_OVERRIDE_KEY } from './keys'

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

export interface CreateUnibridgeOptions {
  /** Ready-made bridge. Takes precedence over `options`. */
  bridge?: Bridge
  /** Options for the bridge the plugin creates itself. */
  options?: CreateBridgeOptions
  /** Start connecting on install. Default `true`. */
  autoConnect?: boolean
  /** Layered safe-area options (overrides + optional CSS custom properties). */
  safeArea?: UnibridgeSafeAreaOptions
  /** Per-dimension viewport overrides for `useViewport`; host and browser data fill missing axes. */
  viewport?: Partial<ViewportSnapshot>
  /** Optional host theme color → CSS custom property binding. */
  theme?: UnibridgeThemeOptions
  /** Options forwarded to `createControls(bridge, controls)`. */
  controls?: ControlsOptions
}

/**
 * Vue plugin: provides bridge + controls via injection keys.
 * Fallback UI in plugin-only mode is rendered through `<ControlSlot>` in the app shell.
 */
export function createUnibridge(pluginOptions: CreateUnibridgeOptions = {}): Plugin {
  return {
    install(app: App) {
      const ownsBridge = !pluginOptions.bridge
      const bridge = pluginOptions.bridge ?? createBridge(pluginOptions.options)
      const controls = createControls(bridge, pluginOptions.controls)

      app.provide(BRIDGE_KEY, bridge)
      app.provide(CONTROLS_KEY, controls)
      app.provide(SAFE_AREA_INSETS_KEY, pluginOptions.safeArea?.insets)
      app.provide(VIEWPORT_OVERRIDE_KEY, pluginOptions.viewport)

      // Connecting touches the host SDK: never during SSR (no window, no adapter side effects).
      if (typeof window !== 'undefined' && pluginOptions.autoConnect !== false) {
        bridge.connect().catch(() => {
          // Failure is exposed through useBridgeState().error.
        })
      }

      let offCss: (() => void) | undefined
      let offThemeCss: (() => void) | undefined
      if (pluginOptions.safeArea?.cssVars && typeof document !== 'undefined') {
        offCss = syncSafeAreaCss(bridge, document.documentElement, pluginOptions.safeArea.insets)
      }
      if (pluginOptions.theme?.cssVars && typeof document !== 'undefined') {
        offThemeCss = syncThemeCss(bridge, document.documentElement, pluginOptions.theme.cssVars)
      }

      app.onUnmount(() => {
        offCss?.()
        offThemeCss?.()
        controls.dispose()
        if (ownsBridge) bridge.dispose()
      })
    },
  }
}
