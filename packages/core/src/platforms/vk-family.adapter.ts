import bridge from '@vkontakte/vk-bridge'

import { UnibridgeError } from '../errors'
import type {
  AdapterSession,
  ColorScheme,
  FeatureMap,
  LaunchInfo,
  OperatingSystem,
  PlatformAdapter,
  ThemeFeature,
  UnibridgeUser,
} from '../types'
import { createMediaQueryTheme } from '../utils'
import { readVkLaunch } from './vk-launch'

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

export function createVkFamilyAdapter(id: 'vk' | 'ok'): PlatformAdapter<VkBridge> {
  return {
    id,
    async connect({ env }): Promise<AdapterSession<VkBridge>> {
      const launchParams = readVkLaunch(env)
      if (!launchParams) {
        throw new UnibridgeError('platform_unavailable', `${id} launch parameters are missing`)
      }
      const { params, raw } = launchParams

      // Both hosts expect `VKWebAppInit` as early as possible; config events start after it.
      try {
        await bridge.send('VKWebAppInit')
      } catch (cause) {
        throw wrapFailure(`${id} VKWebAppInit failed`, cause)
      }

      const userId = params.get('vk_user_id')
      const os = mapOs(params.get('vk_platform'))
      const launch: LaunchInfo = {
        platform: id,
        os,
        startParam: env.window?.location.hash.replace(/^#/, '') || undefined,
        locale: params.get('vk_language') ?? undefined,
        user: userId && userId !== '0' ? await readUser(userId) : undefined,
        signedPayload: { kind: 'vk-launch-params', raw },
      }

      const features: Partial<FeatureMap> = {
        // Init already fired during connect; the VK family has no separate "loaded" signal.
        lifecycle: {
          ready: () => {},
          close: () => void bridge.send('VKWebAppClose', { status: 'success' }).catch(() => {}),
        },
        links: { openLink: (url) => void env.window?.open(url, '_blank', 'noopener,noreferrer') },
      }

      if (id === 'vk') {
        features.theme = vkTheme(env)
        features.storage = {
          scope: 'account',
          async get(key) {
            const { keys } = await bridge.send('VKWebAppStorageGet', { keys: [key] })
            const value = keys[0]?.value
            return value ? value : null
          },
          async set(key, value) {
            await bridge.send('VKWebAppStorageSet', { key, value })
          },
          async remove(key) {
            await bridge.send('VKWebAppStorageSet', { key, value: '' })
          },
        }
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
        // OK has no GetConfig; follow the system scheme.
        features.theme = createMediaQueryTheme(env)
      }

      // OK delivers haptics on iOS only; `supports` reflects what the host announced.
      if (bridge.supports('VKWebAppTapticImpactOccurred') && (id === 'vk' || os === 'ios')) {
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

      return { launch, features, native: bridge }
    },
  }
}
