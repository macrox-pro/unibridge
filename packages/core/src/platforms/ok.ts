import type { PlatformDefinition } from '../types'
import { isOkLaunch, readVkLaunch } from './vk-launch'

/** OK launches through the same `@vkontakte/vk-bridge` protocol; `vk_client=ok` tells it apart. */
export const okPlatform: PlatformDefinition = {
  id: 'ok',
  detect(env) {
    const launch = readVkLaunch(env)
    return launch !== undefined && isOkLaunch(launch)
  },
  load: () => import('./vk-family.adapter').then((m) => m.createVkFamilyAdapter('ok')),
}
