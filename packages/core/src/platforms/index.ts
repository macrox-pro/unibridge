import type { PlatformDefinition } from '../types'
import { maxPlatform } from './max'
import { okPlatform } from './ok'
import { telegramPlatform } from './telegram'
import { vkPlatform } from './vk'

export { maxPlatform, okPlatform, telegramPlatform, vkPlatform }

/**
 * Built-in platforms enabled for this build. Each condition is a compile-time
 * constant when the `unibridge()` Vite plugin defines the flag, so the bundler drops
 * the definition together with its lazily imported adapter. An undefined flag keeps
 * the platform (all-in-one default).
 */
export function getBuiltinPlatforms(): PlatformDefinition[] {
  const platforms: PlatformDefinition[] = []
  if (typeof __UNIBRIDGE_TELEGRAM__ === 'undefined' || __UNIBRIDGE_TELEGRAM__) platforms.push(telegramPlatform)
  if (typeof __UNIBRIDGE_MAX__ === 'undefined' || __UNIBRIDGE_MAX__) platforms.push(maxPlatform)
  // OK is checked before VK because both read the same launch parameters.
  if (typeof __UNIBRIDGE_OK__ === 'undefined' || __UNIBRIDGE_OK__) platforms.push(okPlatform)
  if (typeof __UNIBRIDGE_VK__ === 'undefined' || __UNIBRIDGE_VK__) platforms.push(vkPlatform)
  return platforms
}
