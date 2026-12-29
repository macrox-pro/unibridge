export { createBridge, definePlatform } from './bridge'
export type { Bridge, BridgeState, BridgeStatus, CreateBridgeOptions } from './bridge'
export { createControls } from './controls/create-controls'
export type { ControlApi, Controls, DialogControlApi } from './controls/create-controls'
export { createEnvironment } from './environment'
export { isUnibridgeError, UnibridgeError } from './errors'
export type { UnibridgeErrorCode } from './errors'
export { getBuiltinPlatforms, maxPlatform, telegramPlatform, vkPlatform } from './platforms/index'
export { assertDialog } from './dialog'
export { assertShareRequest } from './share'
export { createStorage } from './storage'
export type { StorageBackend } from './storage'
export { clampVkInsets, readCssSafeArea, resolveSafeArea, syncSafeAreaCss, ZERO_INSETS } from './safe-area'
export type { ResolveSafeAreaInput } from './safe-area'
export { readBrowserViewport, resolveViewport } from './viewport'
export type { ResolveViewportInput } from './viewport'
export {
  mapTelegramThemeParams,
  resolveThemeCssNames,
  syncThemeCss,
  TELEGRAM_THEME_PARAM_SLOTS,
  THEME_COLOR_SLOTS,
} from './theme'
export type { TelegramThemeParams } from './theme'
export type * from './types'
