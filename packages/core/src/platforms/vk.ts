import type { PlatformDefinition } from '../types'
import { isOkLaunch, readVkLaunch } from './vk-launch'

export const vkPlatform: PlatformDefinition = {
  id: 'vk',
  detect(env) {
    const launch = readVkLaunch(env)
    return launch !== undefined && !isOkLaunch(launch)
  },
  load: () => import('./vk-family.adapter').then((m) => m.createVkFamilyAdapter('vk')),
}
