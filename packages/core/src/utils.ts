import { UnibridgeError } from './errors'
import type { ColorScheme, Environment, ThemeFeature, Unsubscribe } from './types'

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

/** Theme feature backed by the `prefers-color-scheme` media query. */
export function createMediaQueryTheme(env: Environment): ThemeFeature {
  const query = env.window?.matchMedia?.('(prefers-color-scheme: dark)')
  const read = (): ColorScheme => (query?.matches ? 'dark' : 'light')
  return {
    colorScheme: read,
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
