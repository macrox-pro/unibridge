export const MOCK_HOSTS = ['telegram', 'vk', 'ok', 'max', 'browser', 'fail'] as const
export type MockHost = (typeof MOCK_HOSTS)[number]

const PUBLISHED_DOCS = 'https://macrox-pro.github.io/unibridge/'
/** Same session key the VK adapter caches a signed launch under. */
const VK_LAUNCH_KEY = 'unibridge:vk-launch'
const TELEGRAM_INIT_KEY = '__telegram__initParams'

export interface PreviewSession {
  allowed: boolean
  warning: string | null
  mock: MockHost | null
}

let session: PreviewSession = { allowed: false, warning: null, mock: null }

function readSession(win: Window, key: string): string | undefined {
  try {
    return win.sessionStorage.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}

function hashParams(win: Window): URLSearchParams {
  return new URLSearchParams((win.location.hash ?? '').replace(/^#/, ''))
}

function telegramHost(win: Window): boolean {
  const hash = hashParams(win)
  if (hash.has('tgWebAppData') || hash.has('tgWebAppPlatform')) return true
  const raw = readSession(win, TELEGRAM_INIT_KEY)
  if (!raw) return false
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>
    return Boolean(stored.tgWebAppData || stored.tgWebAppPlatform)
  } catch {
    return false
  }
}

function isVkLaunch(params: URLSearchParams): boolean {
  const sign = params.get('sign')
  return params.has('vk_app_id') && sign !== null && sign.length > 0
}

function vkHost(win: Window): boolean {
  const search = new URLSearchParams(win.location.search)
  if (isVkLaunch(search)) return true
  const stored = readSession(win, VK_LAUNCH_KEY)
  return stored != null && isVkLaunch(new URLSearchParams(stored))
}

function maxHost(win: Window): boolean {
  const hash = hashParams(win)
  if (hash.has('WebAppData') || hash.has('WebAppPlatform')) return true
  return Boolean(readSession(win, 'WebAppData') || readSession(win, 'WebAppPlatform'))
}

/**
 * True when Telegram, VK/OK, or MAX launch signals are present.
 * Mirrors adapter `detect()` without importing platform definitions, so a
 * single-platform playground build does not pull the other adapters.
 */
export function isRealMiniAppHost(win: Window = window): boolean {
  return telegramHost(win) || vkHost(win) || maxHost(win)
}

/** Host preview must never activate inside a real mini-app WebView. */
export function previewAllowed(win: Window = window): boolean {
  return !isRealMiniAppHost(win)
}

export function parseMockQuery(value: string | null): { mock: MockHost | null; warning?: string } {
  if (value == null || value === '') return { mock: null }
  if ((MOCK_HOSTS as readonly string[]).includes(value)) return { mock: value as MockHost }
  return {
    mock: null,
    warning: `Unknown mock host "${value}". Use telegram, vk, ok, max, browser, or fail.`,
  }
}

/** Docs live next to `/playground/` on Pages; a local playground links the published site. */
export function docsHref(playgroundBase: string, path: string): string {
  const clean = path.replace(/^\//, '')
  if (playgroundBase.includes('/playground')) {
    const docsBase = playgroundBase.replace(/playground\/?$/, '')
    return clean ? `${docsBase}${clean}` : docsBase
  }
  return clean ? `${PUBLISHED_DOCS}${clean}` : PUBLISHED_DOCS
}

export function initPreviewSession(win: Window = window): PreviewSession {
  if (!previewAllowed(win)) {
    session = { allowed: false, warning: null, mock: null }
    return session
  }
  const parsed = parseMockQuery(new URLSearchParams(win.location.search).get('mock'))
  session = { allowed: true, warning: parsed.warning ?? null, mock: parsed.mock }
  return session
}

export function getPreviewSession(): PreviewSession {
  return session
}

/** Reloads with `?mock=` because the bridge is created once at boot. */
export function applyPreviewHost(host: 'auto' | MockHost): void {
  const url = new URL(window.location.href)
  if (host === 'auto') url.searchParams.delete('mock')
  else url.searchParams.set('mock', host)
  window.location.assign(url.toString())
}
