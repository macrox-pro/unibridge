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
  const rawHash = (target?.location?.hash ?? '').replace(/^#/, '')
  return {
    window: target,
    rawSearch,
    search: new URLSearchParams(rawSearch),
    rawHash,
    hash: new URLSearchParams(rawHash),
    session: safeSession(target),
  }
}

/** Safely reads a string from sessionStorage, returning `undefined` when unavailable. */
export function readSession(env: Environment, key: string): string | undefined {
  try {
    return env.session?.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}

/** Safely writes a string to sessionStorage, ignoring storage errors in embedded contexts. */
export function writeSession(env: Environment, key: string, value: string): void {
  try {
    env.session?.setItem(key, value)
  } catch {
    // Storage may be blocked in embedded contexts.
  }
}

/** Reads a JSON value saved by a host SDK in sessionStorage. */
export function readSessionJson(env: Environment, key: string): Record<string, unknown> | undefined {
  const raw = readSession(env, key)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as Record<string, unknown>
  } catch {
    return undefined
  }
}
