import type { PlatformDefinition } from '../types'

/**
 * MAX passes launch data in the URL hash (`WebAppData`, `WebAppPlatform`, ...) and its
 * SDK keeps them in sessionStorage under the same keys.
 */
export const maxPlatform: PlatformDefinition = {
  id: 'max',
  detect(env) {
    if (env.hash.has('WebAppData') || env.hash.has('WebAppPlatform')) return true
    try {
      return Boolean(env.session?.getItem('WebAppData') || env.session?.getItem('WebAppPlatform'))
    } catch {
      return false
    }
  },
  load: () => import('./max.adapter').then((m) => m.maxAdapter),
}
