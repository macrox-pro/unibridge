import { UnibridgeError } from '../errors'
import { toLocation } from '../location'
import { createStorage } from '../storage'
import type { AdapterSession, FeatureMap, PlatformAdapter, ViewportFeature } from '../types'
import { createMediaQueryTheme } from '../utils'
import { createViewportStore, readBrowserViewport } from '../viewport'

function createBrowserViewport(win: Window | undefined): { feature: ViewportFeature; dispose: () => void } {
  const store = createViewportStore(readBrowserViewport(win))
  const update = () => store.set(readBrowserViewport(win))
  const visual = win?.visualViewport
  const listenWindow = typeof win?.addEventListener === 'function'
  const listenVisual = visual != null && typeof visual.addEventListener === 'function'
  if (win && listenWindow) win.addEventListener('resize', update)
  if (visual && listenVisual) visual.addEventListener('resize', update)
  return {
    feature: store.feature,
    dispose() {
      if (win && listenWindow) win.removeEventListener('resize', update)
      if (visual && listenVisual) visual.removeEventListener('resize', update)
      store.clear()
    },
  }
}

/**
 * Fallback used outside any mini-app host (local development, plain web). It exposes
 * the features a regular browser can honour, so app code runs unchanged.
 */
export const browserAdapter: PlatformAdapter<Window | undefined> = {
  id: 'browser',
  async connect({ env }): Promise<AdapterSession<Window | undefined>> {
    const win = env.window
    const viewport = createBrowserViewport(win)
    const features: Partial<FeatureMap> = {
      lifecycle: { ready: () => {}, close: () => win?.close() },
      links: { openLink: (url) => void win?.open(url, '_blank', 'noopener,noreferrer') },
      theme: createMediaQueryTheme(env),
      viewport: viewport.feature,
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
              ({ coords }) => {
                try {
                  resolve(toLocation(coords.latitude, coords.longitude, coords.accuracy, 'Browser geolocation'))
                } catch (error) {
                  reject(error)
                }
              },
              (error) => {
                reject(
                  new UnibridgeError(
                    error.code === 1 ? 'user_declined' : 'request_failed',
                    error.code === 1 ? 'The user declined to share the location' : 'Browser geolocation failed',
                    { cause: error },
                  ),
                )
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
      dispose: viewport.dispose,
    }
  },
}
