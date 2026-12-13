import type { Plugin } from 'vite'

export const BUILTIN_PLATFORM_IDS = ['telegram', 'vk', 'ok', 'max'] as const

export type BuiltinPlatformId = (typeof BUILTIN_PLATFORM_IDS)[number]

export interface UnibridgeViteOptions {
  /**
   * Platforms to keep in the bundle. `'all'` (default) keeps everything.
   * Resolution order: this option, the `UNIBRIDGE_PLATFORMS` environment variable
   * (comma separated), the Vite `--mode` when it is a platform id, then `'all'`.
   */
  platforms?: readonly BuiltinPlatformId[] | 'all'
}

function parseList(value: string, source: string): BuiltinPlatformId[] {
  const ids = value
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
  for (const id of ids) {
    if (!(BUILTIN_PLATFORM_IDS as readonly string[]).includes(id)) {
      throw new Error(`[unibridge] Unknown platform "${id}" in ${source}. Known: ${BUILTIN_PLATFORM_IDS.join(', ')}`)
    }
  }
  return ids as BuiltinPlatformId[]
}

/** Pure resolution step, exported for tests. */
export function resolvePlatforms(
  options: UnibridgeViteOptions,
  mode: string,
  envValue: string | undefined,
): readonly BuiltinPlatformId[] {
  if (options.platforms && options.platforms !== 'all') return options.platforms
  if (options.platforms === 'all') return BUILTIN_PLATFORM_IDS
  if (envValue?.trim() && envValue.trim() !== 'all') return parseList(envValue, 'UNIBRIDGE_PLATFORMS')
  if ((BUILTIN_PLATFORM_IDS as readonly string[]).includes(mode)) return [mode as BuiltinPlatformId]
  return BUILTIN_PLATFORM_IDS
}

/** Defines the compile-time platform flags so unused platforms are removed from the bundle. */
export function unibridge(options: UnibridgeViteOptions = {}): Plugin {
  return {
    name: 'unibridge',
    config(_config, { mode }) {
      const enabled = resolvePlatforms(options, mode, process.env.UNIBRIDGE_PLATFORMS)
      const define: Record<string, string> = {}
      for (const id of BUILTIN_PLATFORM_IDS) {
        define[`__UNIBRIDGE_${id.toUpperCase()}__`] = JSON.stringify(enabled.includes(id))
      }
      return { define }
    },
  }
}
