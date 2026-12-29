import type { Bridge, Controls, Insets, ViewportSnapshot } from '@unibridge/core'
import type { InjectionKey } from 'vue'

export const BRIDGE_KEY: InjectionKey<Bridge> = Symbol('unibridge.bridge')
export const CONTROLS_KEY: InjectionKey<Controls> = Symbol('unibridge.controls')
/** Provider-level safe-area override (`safeArea.insets`). */
export const SAFE_AREA_INSETS_KEY: InjectionKey<Partial<Insets> | undefined> = Symbol('unibridge.safeAreaInsets')
/** Provider/plugin viewport override (`viewport`). */
export const VIEWPORT_OVERRIDE_KEY: InjectionKey<Partial<ViewportSnapshot> | undefined> =
  Symbol('unibridge.viewportOverride')
