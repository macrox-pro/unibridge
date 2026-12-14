import bridge from '@vkontakte/vk-bridge'

import { UnibridgeError } from '../errors'
import { assertShareRequest } from '../share'
import { createStorage } from '../storage'
import type {
  AdapterSession,
  ColorScheme,
  FeatureMap,
  LaunchInfo,
  Location,
  OperatingSystem,
  PlatformAdapter,
  ThemeFeature,
  UnibridgeUser,
} from '../types'
import { createMediaQueryTheme } from '../utils'
import { isOkLaunch, readVkLaunch } from './vk-launch'

export type VkBridge = typeof bridge

function mapOs(platform: string | null): OperatingSystem {
  if (!platform) return 'unknown'
  if (platform.includes('android')) return 'android'
  if (platform.includes('iphone') || platform.includes('ipad') || platform.includes('ios')) return 'ios'
  if (platform.includes('desktop')) return 'desktop'
  if (platform.includes('web')) return 'web'
  return 'unknown'
}

function wrapFailure(message: string, error: unknown): UnibridgeError {
  const type = (error as { error_type?: string } | undefined)?.error_type
  const reason = (error as { error_data?: { error_reason?: string } } | undefined)?.error_data?.error_reason
  const declined = type === 'client_error' && (reason ?? '').toLowerCase().includes('denied')
  return new UnibridgeError(declined ? 'user_declined' : 'request_failed', message, { cause: error })
}

async function readUser(id: string): Promise<UnibridgeUser> {
  const user: UnibridgeUser = { id }
  try {
    const info = (await bridge.send('VKWebAppGetUserInfo')) as {
      first_name?: string
      last_name?: string
      photo_200?: string
    }
    user.firstName = info.first_name
    user.lastName = info.last_name
    user.photoUrl = info.photo_200
  } catch {
    // Names are optional; the signed launch parameters already prove the id.
  }
  return user
}

function vkTheme(env: Parameters<typeof createMediaQueryTheme>[0]): ThemeFeature {
  const fallback = createMediaQueryTheme(env)
  let current: ColorScheme | undefined
  const handlers = new Set<(scheme: ColorScheme) => void>()
  bridge.subscribe((event) => {
    if (event.detail.type !== 'VKWebAppUpdateConfig') return
    const appearance = (event.detail.data as { appearance?: string }).appearance
    if (appearance !== 'light' && appearance !== 'dark') return
    current = appearance
    for (const handler of handlers) handler(appearance)
  })
  return {
    colorScheme: () => current ?? fallback.colorScheme(),
    subscribe(handler) {
      handlers.add(handler)
      return () => handlers.delete(handler)
    },
  }
}

function readExtras(params: URLSearchParams, client: 'vk' | 'ok'): LaunchInfo['extras'] {
  const ref = params.get('vk_ref') || undefined
  const appId = params.get('vk_app_id') || undefined
  const platform = params.get('vk_platform') || undefined
  return {
    vk: {
      client,
      ...(ref ? { ref } : {}),
      ...(appId ? { appId } : {}),
      ...(platform ? { platform } : {}),
    },
  }
}

/** VK and OK share this adapter. OK is the same bridge with a smaller feature set. */
export const vkAdapter: PlatformAdapter<VkBridge> = {
  id: 'vk',
  async connect({ env }): Promise<AdapterSession<VkBridge>> {
    const launchParams = readVkLaunch(env)
    if (!launchParams) {
      throw new UnibridgeError('platform_unavailable', 'vk launch parameters are missing')
    }
    const { params, raw } = launchParams
    const client = isOkLaunch(launchParams) ? 'ok' : 'vk'

    try {
      await bridge.send('VKWebAppInit')
    } catch (cause) {
      throw wrapFailure('vk VKWebAppInit failed', cause)
    }

    const userId = params.get('vk_user_id')
    const os = mapOs(params.get('vk_platform'))
    const launch: LaunchInfo = {
      platform: 'vk',
      os,
      startParam: env.window?.location.hash.replace(/^#/, '') || undefined,
      locale: params.get('vk_language') ?? undefined,
      user: userId && userId !== '0' ? await readUser(userId) : undefined,
      signedPayload: { kind: 'vk-launch-params', raw },
      extras: readExtras(params, client),
    }

    const features: Partial<FeatureMap> = {
      lifecycle: {
        ready: () => {},
        close: () => void bridge.send('VKWebAppClose', { status: 'success' }).catch(() => {}),
      },
      links: { openLink: (url) => void env.window?.open(url, '_blank', 'noopener,noreferrer') },
    }

    if (client === 'vk') {
      features.theme = vkTheme(env)
      features.cloudStorage = createStorage(
        { emptyValueIsAbsent: true },
        {
          async get(key) {
            const { keys } = await bridge.send('VKWebAppStorageGet', { keys: [key] })
            return keys[0]?.value
          },
          async set(key, value) {
            await bridge.send('VKWebAppStorageSet', { key, value })
          },
          async remove(key) {
            await bridge.send('VKWebAppStorageSet', { key, value: '' })
          },
        },
      )
      features.phone = {
        async request() {
          try {
            const result = await bridge.send('VKWebAppGetPhoneNumber')
            return { phone: result.phone_number, proof: { sign: result.sign } }
          } catch (cause) {
            throw wrapFailure('VKWebAppGetPhoneNumber failed', cause)
          }
        },
      }
    } else {
      features.theme = createMediaQueryTheme(env)
    }

    if (bridge.supports('VKWebAppTapticImpactOccurred') && (client === 'vk' || os === 'ios')) {
      features.haptics = {
        impact(style = 'medium') {
          const mapped = style === 'rigid' ? 'heavy' : style === 'soft' ? 'light' : style
          void bridge.send('VKWebAppTapticImpactOccurred', { style: mapped }).catch(() => {})
        },
        notification(type) {
          void bridge.send('VKWebAppTapticNotificationOccurred', { type }).catch(() => {})
        },
        selection() {
          void bridge.send('VKWebAppTapticSelectionChanged').catch(() => {})
        },
      }
    }

    if (bridge.supports('VKWebAppOpenCodeReader')) {
      features.qr = {
        async scan() {
          try {
            const result = await bridge.send('VKWebAppOpenCodeReader')
            return result.code_data
          } catch (cause) {
            throw wrapFailure('VKWebAppOpenCodeReader failed', cause)
          }
        },
      }
    }

    features.share = {
      async share(request, options) {
        assertShareRequest(request)
        const payload: { link?: string; text?: string; user_id?: number } = {}
        if (request.link?.trim()) payload.link = request.link
        if (request.text?.trim()) payload.text = request.text
        if (options?.vk?.userId !== undefined) payload.user_id = options.vk.userId
        try {
          await bridge.send('VKWebAppShare', payload)
        } catch (cause) {
          throw wrapFailure('VKWebAppShare failed', cause)
        }
      },
    }

    if (client === 'vk' && bridge.supports('VKWebAppGetGeodata')) {
      features.location = {
        async get() {
          try {
            const data = await bridge.send('VKWebAppGetGeodata')
            if (!data.available) {
              throw new UnibridgeError('request_failed', 'VK location services are unavailable')
            }
            const { lat, long: lng, accuracy } = data
            if (typeof lat !== 'number' || !Number.isFinite(lat) || typeof lng !== 'number' || !Number.isFinite(lng)) {
              throw new UnibridgeError('request_failed', 'VKWebAppGetGeodata returned invalid coordinates')
            }
            const location: Location = { lat, lng }
            if (typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0) {
              location.accuracy = accuracy
            }
            return location
          } catch (cause) {
            if (cause instanceof UnibridgeError) throw cause
            throw wrapFailure('VKWebAppGetGeodata failed', cause)
          }
        },
      }
    }

    return { launch, features, native: bridge }
  },
}
