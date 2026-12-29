import bridge from '@vkontakte/vk-bridge'
import type { VKBridgeSubscribeHandler } from '@vkontakte/vk-bridge'

import { UnibridgeError } from '../errors'
import { createFullscreenStore } from '../fullscreen'
import { toLocation } from '../location'
import { clampVkInsets } from '../safe-area'
import { normalizeShare } from '../share'
import { createStorage } from '../storage'
import type {
  AdapterSession,
  ColorScheme,
  Environment,
  FeatureMap,
  FullscreenFeature,
  FullscreenSnapshot,
  Insets,
  LaunchInfo,
  OperatingSystem,
  PlatformAdapter,
  SafeAreaFeature,
  SafeAreaLayers,
  ThemeFeature,
  UnibridgeUser,
  ViewportFeature,
  ViewportSnapshot,
} from '../types'
import { createMediaQueryTheme } from '../utils'
import { createViewportStore, isValidViewportDimension, readBrowserViewport, resolveViewport } from '../viewport'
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

function createVkTheme(env: Parameters<typeof createMediaQueryTheme>[0]): { theme: ThemeFeature; dispose: () => void } {
  const fallback = createMediaQueryTheme(env)
  let current: ColorScheme | undefined
  const handlers = new Set<(scheme: ColorScheme) => void>()
  const listener: VKBridgeSubscribeHandler = (event) => {
    if (event.detail.type !== 'VKWebAppUpdateConfig') return
    const appearance = (event.detail.data as { appearance?: string }).appearance
    if (appearance !== 'light' && appearance !== 'dark') return
    current = appearance
    for (const handler of handlers) handler(appearance)
  }
  bridge.subscribe(listener)
  return {
    theme: {
      colorScheme: () => current ?? fallback.colorScheme(),
      colors: () => undefined,
      subscribe(handler) {
        handlers.add(handler)
        return () => handlers.delete(handler)
      },
    },
    dispose() {
      handlers.clear()
      bridge.unsubscribe(listener)
    },
  }
}

function readVkInsets(data: unknown): Insets | undefined {
  const insets = (data as { insets?: Insets } | undefined)?.insets
  if (!insets) return undefined
  if (
    typeof insets.top !== 'number' ||
    typeof insets.right !== 'number' ||
    typeof insets.bottom !== 'number' ||
    typeof insets.left !== 'number'
  ) {
    return undefined
  }
  return clampVkInsets({
    top: insets.top,
    right: insets.right,
    bottom: insets.bottom,
    left: insets.left,
  })
}

function createVkSafeArea(): { feature: SafeAreaFeature; dispose: () => void } {
  let current: SafeAreaLayers | undefined
  const handlers = new Set<(value: SafeAreaLayers | undefined) => void>()
  const listener: VKBridgeSubscribeHandler = (event) => {
    if (event.detail.type !== 'VKWebAppUpdateConfig' && event.detail.type !== 'VKWebAppUpdateInsets') return
    const insets = readVkInsets(event.detail.data)
    if (!insets) return
    current = { device: insets, content: { top: 0, right: 0, bottom: 0, left: 0 } }
    for (const handler of handlers) handler(current)
  }
  bridge.subscribe(listener)
  return {
    feature: {
      get: () => current,
      subscribe(handler) {
        handlers.add(handler)
        return () => handlers.delete(handler)
      },
    },
    dispose() {
      handlers.clear()
      bridge.unsubscribe(listener)
    },
  }
}

function createVkFullscreen(): {
  feature: FullscreenFeature
  apply(data: unknown, source: 'initial' | 'event'): void
  dispose: () => void
} {
  const store = createFullscreenStore()
  let disposed = false
  let eventIntegrationSeen = false

  const apply = (data: unknown, source: 'initial' | 'event'): void => {
    if (disposed) return
    if (typeof data !== 'object' || data === null) return
    if (!Object.prototype.hasOwnProperty.call(data, 'integration')) return
    if (source === 'event') eventIntegrationSeen = true
    else if (eventIntegrationSeen) return
    const integration = (data as { integration?: unknown }).integration
    let snapshot: FullscreenSnapshot | undefined
    if (integration === 'fullscreen' || integration === 'popup_fullscreen') {
      snapshot = { fullscreen: true, scope: 'host-placement' }
    } else if (integration === 'content' || integration === 'popup') {
      snapshot = { fullscreen: false, scope: 'host-placement' }
    }
    store.set(snapshot)
  }

  const listener: VKBridgeSubscribeHandler = (event) => {
    if (disposed || event.detail.type !== 'VKWebAppUpdateConfig') return
    apply(event.detail.data, 'event')
  }
  bridge.subscribe(listener)
  return {
    feature: store.feature,
    apply,
    dispose() {
      disposed = true
      bridge.unsubscribe(listener)
      store.clear()
    },
  }
}

function createVkViewport(env: Environment): {
  feature: ViewportFeature
  apply(data: unknown, source: 'initial' | 'event'): void
  dispose: () => void
} {
  const host: Partial<ViewportSnapshot> = {}
  const updatedByEvent = { width: false, height: false }
  let disposed = false
  const store = createViewportStore(resolveViewport({ host, browser: readBrowserViewport(env.window) }))

  const apply = (data: unknown, source: 'initial' | 'event'): void => {
    if (disposed) return
    const config = (data ?? {}) as { viewport_width?: unknown; viewport_height?: unknown }
    const width = isValidViewportDimension(config.viewport_width) ? config.viewport_width : undefined
    const height = isValidViewportDimension(config.viewport_height) ? config.viewport_height : undefined
    if (source === 'event') {
      if (width !== undefined) updatedByEvent.width = true
      if (height !== undefined) updatedByEvent.height = true
    }
    let touched = false
    if (width !== undefined && !(source === 'initial' && updatedByEvent.width)) {
      host.width = width
      touched = true
    }
    if (height !== undefined && !(source === 'initial' && updatedByEvent.height)) {
      host.height = height
      touched = true
    }
    if (touched) store.set(resolveViewport({ host, browser: readBrowserViewport(env.window) }))
  }

  const listener: VKBridgeSubscribeHandler = (event) => {
    if (event.detail.type !== 'VKWebAppUpdateConfig') return
    apply(event.detail.data, 'event')
  }
  bridge.subscribe(listener)
  return {
    feature: store.feature,
    apply,
    dispose() {
      disposed = true
      bridge.unsubscribe(listener)
      store.clear()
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
    const fullscreen = client === 'vk' ? createVkFullscreen() : undefined

    try {
      await bridge.send('VKWebAppInit')
    } catch (cause) {
      fullscreen?.dispose()
      throw wrapFailure('vk VKWebAppInit failed', cause)
    }

    const userId = params.get('vk_user_id')
    const os = mapOs(params.get('vk_platform'))
    const launch: LaunchInfo = {
      platform: 'vk',
      os,
      startParam: env.rawHash || undefined,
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

    const disposers: Array<() => void> = []
    if (fullscreen) {
      features.fullscreen = fullscreen.feature
      disposers.push(fullscreen.dispose)
    }
    const viewport = createVkViewport(env)
    features.viewport = viewport.feature
    disposers.push(viewport.dispose)
    void bridge.send('VKWebAppGetConfig').then(
      (data) => {
        viewport.apply(data, 'initial')
        fullscreen?.apply(data, 'initial')
      },
      () => {},
    )
    if (client === 'vk') {
      const vkTheme = createVkTheme(env)
      features.theme = vkTheme.theme
      disposers.push(vkTheme.dispose)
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

    if (os === 'ios') {
      const safeArea = createVkSafeArea()
      features.safeArea = safeArea.feature
      disposers.push(safeArea.dispose)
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
        const base = normalizeShare(request)
        const payload: { link?: string; text?: string; user_id?: number } = {
          ...base,
          ...(options?.vk?.userId !== undefined ? { user_id: options.vk.userId } : {}),
        }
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
            return toLocation(data.lat, data.long, data.accuracy, 'VKWebAppGetGeodata')
          } catch (cause) {
            if (cause instanceof UnibridgeError) throw cause
            throw wrapFailure('VKWebAppGetGeodata failed', cause)
          }
        },
      }
    }

    return {
      launch,
      features,
      native: bridge,
      dispose:
        disposers.length === 0
          ? undefined
          : () => {
              for (const dispose of disposers) dispose()
            },
    }
  },
}
