import { readSessionJson } from '../environment'
import type { PlatformDefinition } from '../types'

/** Telegram passes launch data in the URL hash (`tgWebAppData`, `tgWebAppPlatform`, ...). */
export const telegramPlatform: PlatformDefinition = {
  id: 'telegram',
  detect(env) {
    if (env.hash.has('tgWebAppData') || env.hash.has('tgWebAppPlatform')) return true
    const stored = readSessionJson(env, '__telegram__initParams')
    return Boolean(stored?.tgWebAppData || stored?.tgWebAppPlatform)
  },
  load: () => import('./telegram.adapter').then((m) => m.telegramAdapter),
}
