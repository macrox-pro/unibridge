import { UnibridgeError } from './errors'
import type { BackButtonFeature, ColorScheme, Environment, ThemeFeature, UnibridgeUser, Unsubscribe } from './types'

const scriptCache = new WeakMap<object, Map<string, Promise<void>>>()

/** Injects a script once per window and resolves when it has loaded. */
export function loadScript(env: Environment, url: string): Promise<void> {
  const win = env.window
  if (!win) {
    return Promise.reject(new UnibridgeError('sdk_load_failed', `Cannot load ${url} without a window`))
  }
  let perWindow = scriptCache.get(win)
  if (!perWindow) {
    perWindow = new Map()
    scriptCache.set(win, perWindow)
  }
  const cached = perWindow.get(url)
  if (cached) return cached
  const promise = new Promise<void>((resolve, reject) => {
    const script = win.document.createElement('script')
    script.src = url
    script.async = true
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () => {
      perWindow.delete(url)
      reject(new UnibridgeError('sdk_load_failed', `Failed to load platform SDK: ${url}`))
    })
    win.document.head.appendChild(script)
  })
  perWindow.set(url, promise)
  return promise
}

/** Resolves a global host SDK handle, loading `sdkUrl` first when absent. */
export async function ensureSdk<T>(
  env: Environment,
  sdkUrl: string | false,
  read: (env: Environment) => T | undefined,
  label: string,
): Promise<T> {
  let sdk = read(env)
  if (!sdk && sdkUrl !== false) {
    await loadScript(env, sdkUrl)
    sdk = read(env)
  }
  if (!sdk) throw new UnibridgeError('sdk_load_failed', `${label} is not available`)
  return sdk
}

/** Theme feature backed by the `prefers-color-scheme` media query. */
export function createMediaQueryTheme(env: Environment): ThemeFeature {
  const query = env.window?.matchMedia?.('(prefers-color-scheme: dark)')
  const read = (): ColorScheme => (query?.matches ? 'dark' : 'light')
  return {
    colorScheme: read,
    colors: () => undefined,
    subscribe(handler): Unsubscribe {
      if (!query) return () => {}
      const listener = () => handler(read())
      query.addEventListener('change', listener)
      return () => query.removeEventListener('change', listener)
    },
  }
}

/** Runs a promise-returning SDK call without surfacing rejections (fire-and-forget UI effects). */
export function fireAndForget(task: unknown): void {
  if (task && typeof (task as Promise<unknown>).catch === 'function') {
    ;(task as Promise<unknown>).catch(() => {})
  }
}

export interface RawWebAppUser {
  id: number
  first_name?: string
  last_name?: string
  username?: string
  language_code?: string
  photo_url?: string
}

/** Maps Telegram/MAX `initDataUnsafe.user` to a universal `UnibridgeUser`. */
export function mapWebAppUser(user: RawWebAppUser | undefined): UnibridgeUser | undefined {
  if (!user) return undefined
  return {
    id: String(user.id),
    firstName: user.first_name,
    lastName: user.last_name,
    username: user.username,
    languageCode: user.language_code,
    photoUrl: user.photo_url,
  }
}

/** Extracts optional `chatType` / `chatInstance` fields from Telegram/MAX `initDataUnsafe`. */
export function readChatExtras(initData: {
  chat_type?: string
  chat_instance?: string
}): { chatType?: string; chatInstance?: string } | undefined {
  const chatType = initData.chat_type
  const chatInstance = initData.chat_instance
  if (!chatType && !chatInstance) return undefined
  return {
    ...(chatType ? { chatType } : {}),
    ...(chatInstance ? { chatInstance } : {}),
  }
}

/** Wraps a Telegram/MAX-shaped `BackButton` API into `BackButtonFeature`. */
export function wrapBackButton(api: {
  show(): void
  hide(): void
  onClick(handler: () => void): void
  offClick(handler: () => void): void
}): BackButtonFeature {
  return {
    show: () => api.show(),
    hide: () => api.hide(),
    onClick(handler) {
      api.onClick(handler)
      return () => api.offClick(handler)
    },
  }
}
