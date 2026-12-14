import type { PlatformDefinition } from '../types'
import { readVkLaunch } from './vk-launch'

/** VK and OK. OK is the same bridge (`vk_client=ok` or a `vk_platform` ending in `_ok`). */
export const vkPlatform: PlatformDefinition = {
  id: 'vk',
  detect(env) {
    return readVkLaunch(env) !== undefined
  },
  load: () => import('./vk.adapter').then((module) => module.vkAdapter),
}
