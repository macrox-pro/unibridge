import { UnibridgeError } from '../errors'
import { createStorage } from '../storage'
import type { AdapterSession, FeatureMap, Location, PlatformAdapter } from '../types'
import { createMediaQueryTheme } from '../utils'

/**
 * Fallback used outside any mini-app host (local development, plain web). It exposes
 * the features a regular browser can honour, so app code runs unchanged.
 */
export const browserAdapter: PlatformAdapter<Window | undefined> = {
  id: 'browser',
  async connect({ env }): Promise<AdapterSession<Window | undefined>> {
    const win = env.window
    const features: Partial<FeatureMap> = {
      lifecycle: { ready: () => {}, close: () => win?.close() },
      links: { openLink: (url) => void win?.open(url, '_blank', 'noopener,noreferrer') },
      theme: createMediaQueryTheme(env),
    }

    const local = (() => {
      try {
        return win?.localStorage
      } catch {
        return undefined
      }
    })()
    if (local) {
      features.storage = createStorage(
        {},
        {
          get: async (key) => local.getItem(key),
          set: async (key, value) => local.setItem(key, value),
          remove: async (key) => local.removeItem(key),
        },
      )
    }

    const geo = win?.navigator?.geolocation
    if (geo) {
      features.location = {
        get() {
          return new Promise((resolve, reject) => {
            geo.getCurrentPosition(
              (position) => {
                const { latitude: lat, longitude: lng, accuracy } = position.coords
                if (
                  typeof lat !== 'number' ||
                  !Number.isFinite(lat) ||
                  typeof lng !== 'number' ||
                  !Number.isFinite(lng)
                ) {
                  reject(new UnibridgeError('request_failed', 'Browser geolocation returned invalid coordinates'))
                  return
                }
                const location: Location = { lat, lng }
                if (typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0) {
                  location.accuracy = accuracy
                }
                resolve(location)
              },
              (error) => {
                if (error.code === 1) {
                  reject(
                    new UnibridgeError('user_declined', 'The user declined to share the location', { cause: error }),
                  )
                  return
                }
                reject(new UnibridgeError('request_failed', 'Browser geolocation failed', { cause: error }))
              },
            )
          })
        },
      }
    }

    return {
      launch: {
        platform: 'browser',
        os: 'web',
        locale: win?.navigator?.language,
      },
      features,
      native: win,
    }
  },
}
