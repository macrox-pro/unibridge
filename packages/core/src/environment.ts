import type { Environment } from './types'

function safeSession(win: Window | undefined): Storage | undefined {
  try {
    return win?.sessionStorage
  } catch {
    return undefined
  }
}

/** Captures the browser facts adapters rely on. Pass a fake `window` in tests. */
export function createEnvironment(win?: Window & typeof globalThis): Environment {
  const target = win ?? (typeof window === 'undefined' ? undefined : window)
  const rawSearch = target?.location?.search ?? ''
  const rawHash = target?.location?.hash ?? ''
  return {
    window: target,
    rawSearch,
    search: new URLSearchParams(rawSearch),
    hash: new URLSearchParams(rawHash.replace(/^#/, '')),
    session: safeSession(target),
  }
}

/** Reads a JSON value saved by a host SDK in sessionStorage. */
export function readSessionJson(env: Environment, key: string): Record<string, unknown> | undefined {
  try {
    const raw = env.session?.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}
