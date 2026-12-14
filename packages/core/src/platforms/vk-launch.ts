import type { Environment } from '../types'

const STORAGE_KEY = 'unibridge:vk-launch'

export interface VkLaunch {
  /** Raw query string without the leading `?`. Signed by the VK Bridge host (VK or OK) with `sign`. */
  raw: string
  params: URLSearchParams
}

function isLaunch(params: URLSearchParams): boolean {
  return params.has('vk_app_id') && params.has('sign')
}

/**
 * Reads VK Bridge launch parameters from the URL, including an OK host. Mini apps lose the query string after
 * in-app navigation, so the first successful read is kept in sessionStorage.
 */
export function readVkLaunch(env: Environment): VkLaunch | undefined {
  const fromUrl = env.rawSearch.replace(/^\?/, '')
  if (isLaunch(env.search)) {
    try {
      env.session?.setItem(STORAGE_KEY, fromUrl)
    } catch {
      // Storage may be blocked in embedded contexts; the URL read still works.
    }
    return { raw: fromUrl, params: env.search }
  }
  try {
    const stored = env.session?.getItem(STORAGE_KEY)
    if (stored) {
      const params = new URLSearchParams(stored)
      if (isLaunch(params)) return { raw: stored, params }
    }
  } catch {
    // Ignore unreadable storage.
  }
  return undefined
}

export function isOkLaunch(launch: VkLaunch): boolean {
  return launch.params.get('vk_client') === 'ok' || (launch.params.get('vk_platform') ?? '').endsWith('_ok')
}
