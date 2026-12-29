import { describe, expect, it, vi } from 'vitest'

import { fakeEnv } from './test-utils'
import { loadScript } from './utils'

interface FakeScript {
  src: string
  async: boolean
  listeners: Map<string, Array<() => void>>
  addEventListener(type: string, handler: () => void): void
  removeEventListener(type: string, handler: () => void): void
  /** Fires the handlers still attached for `type`. */
  emit(type: string): void
}

const SDK = 'https://example.test/sdk.js'
const TIMEOUT = 15_000

/** A fake window whose document records appended scripts. Each call is a fresh script cache. */
function scriptEnv(): { env: ReturnType<typeof fakeEnv>; scripts: FakeScript[] } {
  const scripts: FakeScript[] = []
  const createElement = (): FakeScript => {
    const listeners = new Map<string, Array<() => void>>()
    return {
      src: '',
      async: false,
      listeners,
      addEventListener(type, handler) {
        listeners.set(type, [...(listeners.get(type) ?? []), handler])
      },
      removeEventListener(type, handler) {
        listeners.set(
          type,
          (listeners.get(type) ?? []).filter((candidate) => candidate !== handler),
        )
      },
      emit(type) {
        for (const handler of listeners.get(type) ?? []) handler()
      },
    }
  }
  const document = { createElement, head: { appendChild: (script: FakeScript) => scripts.push(script) } }
  return { env: fakeEnv({ globals: { document } }), scripts }
}

describe('loadScript', () => {
  it('resolves on load, shares one element per URL and caches the result', async () => {
    const { env, scripts } = scriptEnv()
    const first = loadScript(env, SDK, TIMEOUT)
    const second = loadScript(env, SDK, TIMEOUT)
    expect(scripts).toHaveLength(1)
    expect(scripts[0]?.src).toBe(SDK)

    scripts[0]?.emit('load')
    await expect(first).resolves.toBeUndefined()
    await expect(second).resolves.toBeUndefined()
    await expect(loadScript(env, SDK, TIMEOUT)).resolves.toBeUndefined()
    expect(scripts).toHaveLength(1)
  })

  it('rejects with sdk_load_failed on error and loads again on retry', async () => {
    const { env, scripts } = scriptEnv()
    const failed = loadScript(env, SDK, TIMEOUT)
    const outcome = expect(failed).rejects.toMatchObject({ code: 'sdk_load_failed' })
    scripts[0]?.emit('error')
    await outcome

    const retry = loadScript(env, SDK, TIMEOUT)
    expect(scripts).toHaveLength(2)
    scripts[1]?.emit('load')
    await expect(retry).resolves.toBeUndefined()
  })

  it('rejects without a window', async () => {
    await expect(loadScript({ ...fakeEnv(), window: undefined }, SDK, TIMEOUT)).rejects.toMatchObject({
      code: 'sdk_load_failed',
    })
  })

  it('times out when the script neither loads nor errors', async () => {
    vi.useFakeTimers()
    try {
      const { env, scripts } = scriptEnv()
      const stalled = loadScript(env, SDK, TIMEOUT)
      const outcome = expect(stalled).rejects.toMatchObject({ code: 'sdk_load_failed' })
      await vi.advanceTimersByTimeAsync(TIMEOUT - 1)
      expect(scripts[0]?.listeners.get('load')).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1)
      await outcome
      expect(scripts[0]?.listeners.get('load')).toHaveLength(0)

      // The abandoned element no longer reacts: its late events must not disturb the retry.
      const retry = loadScript(env, SDK, TIMEOUT)
      expect(scripts).toHaveLength(2)
      scripts[0]?.emit('error')
      scripts[0]?.emit('load')
      expect(loadScript(env, SDK, TIMEOUT)).toBe(retry)
      scripts[1]?.emit('load')
      await expect(retry).resolves.toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
