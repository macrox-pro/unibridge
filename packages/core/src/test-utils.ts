import { createEnvironment } from './environment'
import type { Environment } from './types'

export interface FakeEnvOptions {
  search?: string
  hash?: string
  session?: Record<string, string>
  /** Extra properties placed on the fake `window` (SDK globals, `open`, ...). */
  globals?: Record<string, unknown>
}

class MemoryStorage {
  constructor(private readonly data: Record<string, string>) {}
  getItem(key: string) {
    return this.data[key] ?? null
  }
  setItem(key: string, value: string) {
    this.data[key] = value
  }
}

/** Builds an `Environment` over a fake window, so detection can be tested without a DOM. */
export function fakeEnv(options: FakeEnvOptions = {}): Environment {
  const win = {
    location: { search: options.search ?? '', hash: options.hash ?? '' },
    sessionStorage: new MemoryStorage({ ...options.session }),
    navigator: { language: 'en' },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    open: () => null,
    close: () => {},
    ...options.globals,
  } as unknown as Window & typeof globalThis
  return createEnvironment(win)
}
