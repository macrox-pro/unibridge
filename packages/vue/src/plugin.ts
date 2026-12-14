import { createBridge, createControls, syncSafeAreaCss } from '@unibridge/core'
import type { Bridge, ControlsOptions, CreateBridgeOptions, Insets } from '@unibridge/core'
import type { App, Plugin } from 'vue'

import { BRIDGE_KEY, CONTROLS_KEY, SAFE_AREA_INSETS_KEY } from './keys'

export interface UnibridgeSafeAreaOptions {
  /** Sync `--ub-safe-*` CSS custom properties onto `document.documentElement`. Default `false`. */
  cssVars?: boolean
  /** Partial inset overrides applied by `useSafeArea` and `syncSafeAreaCss`. */
  insets?: Partial<Insets>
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

      if (pluginOptions.autoConnect !== false) {
        bridge.connect().catch(() => {
          // Failure is exposed through useBridgeState().error.
        })
      }

      let offCss: (() => void) | undefined
      if (pluginOptions.safeArea?.cssVars && typeof document !== 'undefined') {
        offCss = syncSafeAreaCss(bridge, document.documentElement, pluginOptions.safeArea.insets)
      }

      app.onUnmount(() => {
        offCss?.()
        controls.dispose()
        if (ownsBridge) bridge.dispose()
      })
    },
  }
}
