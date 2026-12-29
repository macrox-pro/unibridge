import { UnibridgeError } from '@unibridge/core'
import type { FeatureName, StorageFeature } from '@unibridge/core'
import { describe, expect, it } from 'vitest'

import {
  FEATURE_NAMES,
  PROBE_STORAGE_KEY,
  buildVerificationReport,
  collectVerificationReport,
  formatCollectedAt,
  formatError,
  runSafeProbes,
  summarizeChecks,
  type ReportSnapshot,
} from './index'

const NOW = new Date('2026-12-14T21:00:00.000Z')

function memory(initial?: Record<string, string>): StorageFeature {
  const map = new Map(Object.entries(initial ?? {}))
  return {
    limits: {},
    get: async (key) => map.get(key) ?? null,
    set: async (key, value) => {
      map.set(key, value)
    },
    remove: async (key) => {
      map.delete(key)
    },
  }
}

function snapshot(overrides: Partial<ReportSnapshot> = {}): ReportSnapshot {
  const supported = new Set<FeatureName>(overrides.ready === false ? [] : ['links', 'phone', 'storage'])
  return {
    now: NOW,
    status: 'ready',
    platform: 'telegram',
    scheme: 'light',
    launch: {
      platform: 'telegram',
      os: 'ios',
      clientVersion: '8.0',
      startParam: 'promo',
      extras: { telegram: { chatType: 'private' } },
    },
    ready: true,
    supports: (name) => supported.has(name),
    safeArea: { source: 'host', total: { top: 44, right: 0, bottom: 34, left: 0 } },
    controls: {
      back: { mode: 'native', visible: false },
      main: { mode: 'native', visible: true },
      secondary: { mode: 'fallback', visible: false },
      dialog: { mode: 'native' },
    },
    backPresses: 2,
    log: ['[ok] lifecycle.ready'],
    ...overrides,
  }
}

describe('formatCollectedAt', () => {
  it('formats Europe/Moscow with a fixed +03:00 offset', () => {
    expect(formatCollectedAt(NOW)).toBe('2026-12-15T00:00:00+03:00')
  })
})

describe('formatError', () => {
  it('formats UnibridgeError with code and message', () => {
    expect(formatError(new UnibridgeError('request_failed', 'no motor'))).toBe('request_failed: no motor')
  })

  it('formats Error message and unknown values', () => {
    expect(formatError(new Error('boom'))).toBe('boom')
    expect(formatError('raw')).toBe('raw')
  })
})

describe('summarizeChecks', () => {
  it('counts dispositions including needs-human', () => {
    expect(
      summarizeChecks([
        { id: 'a', disposition: 'probed', detail: '' },
        { id: 'b', disposition: 'needs-human', detail: '' },
        { id: 'c', disposition: 'needs-human', detail: '' },
        { id: 'd', disposition: 'error', detail: '' },
        { id: 'e', disposition: 'unsupported', detail: '' },
        { id: 'f', disposition: 'pending', detail: '' },
      ]),
    ).toEqual({
      probed: 1,
      needsHuman: 2,
      error: 1,
      unsupported: 1,
      pending: 1,
      total: 6,
    })
  })
})

describe('runSafeProbes', () => {
  it('round-trips storage and leaves the probe key absent', async () => {
    const storage = memory({ keep: 'yes' })
    const checks = await runSafeProbes({ storage })
    const roundTrip = checks.find((check) => check.id === 'storage.roundTrip')
    expect(roundTrip).toEqual({ id: 'storage.roundTrip', disposition: 'probed', detail: 'set/get/remove ok' })
    await expect(storage.get(PROBE_STORAGE_KEY)).resolves.toBeNull()
    await expect(storage.get('keep')).resolves.toBe('yes')
    expect(checks.find((check) => check.id === 'cloudStorage.roundTrip')?.disposition).toBe('unsupported')
  })

  it('records a storage mismatch as error', async () => {
    const storage = memory()
    storage.get = async () => 'other'
    const checks = await runSafeProbes({ storage })
    expect(checks.find((check) => check.id === 'storage.roundTrip')).toMatchObject({
      disposition: 'error',
      detail: expect.stringContaining('round-trip mismatch'),
    })
  })

  it('records a thrown haptic call and still runs the rest', async () => {
    const checks = await runSafeProbes({
      haptics: {
        impact() {
          throw new UnibridgeError('request_failed', 'no motor')
        },
        notification() {},
        selection() {},
      },
    })
    expect(checks.find((check) => check.id === 'haptics.impact')).toEqual({
      id: 'haptics.impact',
      disposition: 'error',
      detail: 'request_failed: no motor',
    })
    expect(checks.find((check) => check.id === 'haptics.selection')?.disposition).toBe('probed')
  })

  it('enables closing confirmation and turns it off again', async () => {
    const calls: boolean[] = []
    const checks = await runSafeProbes({
      closingConfirmation: {
        set(enabled) {
          calls.push(enabled)
        },
      },
    })
    expect(calls).toEqual([true, false])
    expect(checks.find((check) => check.id === 'closingConfirmation.set')?.disposition).toBe('probed')
  })

  it('marks every probe pending when the bridge is not ready', async () => {
    let called = false
    const checks = await runSafeProbes(
      {
        lifecycle: {
          ready() {
            called = true
          },
          close() {},
        },
      },
      { ready: false },
    )
    expect(called).toBe(false)
    expect(checks.every((check) => check.disposition === 'pending')).toBe(true)
  })
})

describe('buildVerificationReport', () => {
  it('keeps the snapshot local and marks human checks without a pass', () => {
    const report = buildVerificationReport(snapshot(), [
      { id: 'lifecycle.ready', disposition: 'probed', detail: 'call returned' },
    ])
    expect(report.kind).toBe('unibridge-verification')
    expect(report.collectedAt).toBe('2026-12-15T00:00:00+03:00')
    expect(report.session).toMatchObject({
      platform: 'telegram',
      os: 'ios',
      clientVersion: '8.0',
      startParam: 'promo',
      backPresses: 2,
    })
    expect(report.capabilities.phone).toBe('yes')
    expect(report.capabilities.qr).toBe('no')
    expect(report.capabilities.lifecycle).toBe('no')
    expect(report.capabilities.fullscreen).toBe('no')
    expect(report.launch?.extras?.telegram?.chatType).toBe('private')
    expect(report.log[0]).toBe('[probed] lifecycle.ready: call returned')
    expect(report.log[1]).toBe('[ok] lifecycle.ready')

    const byId = new Map(report.checks.map((check) => [check.id, check]))
    expect(byId.get('phone.request')?.disposition).toBe('needs-human')
    expect(byId.get('qr.scan')?.disposition).toBe('unsupported')
    expect(byId.get('dialog.confirm')?.disposition).toBe('needs-human')
    expect(byId.get('location.get')?.disposition).toBe('unsupported')
    expect(byId.get('links.openLink.tryInstantView')?.disposition).toBe('needs-human')
    expect(byId.has('haptics.impact.disableVibrationFallback')).toBe(false)
    expect(report.checks.every((check) => check.disposition !== 'probed' || check.id === 'lifecycle.ready')).toBe(true)
    expect(new Set(report.checks.map((check) => check.id)).size).toBe(report.checks.length)
    for (const name of FEATURE_NAMES) {
      expect(report.capabilities[name]).toBeDefined()
    }
  })

  it('scopes platform-option human checks to the connected host', () => {
    const maxReport = buildVerificationReport(
      snapshot({
        platform: 'max',
        launch: { platform: 'max', os: 'ios', clientVersion: '1.0' },
        supports: (name) => name === 'links' || name === 'haptics' || name === 'phone' || name === 'storage',
      }),
      [],
    )
    const maxIds = new Set(maxReport.checks.map((check) => check.id))
    expect(maxIds.has('links.openLink.tryInstantView')).toBe(false)
    expect(maxReport.checks.find((check) => check.id === 'haptics.impact.disableVibrationFallback')?.disposition).toBe(
      'needs-human',
    )

    const vkReport = buildVerificationReport(
      snapshot({
        platform: 'vk',
        launch: { platform: 'vk', os: 'android', clientVersion: '1.0', extras: { vk: { client: 'vk' } } },
        supports: (name) => name === 'links' || name === 'haptics',
      }),
      [],
    )
    const vkIds = new Set(vkReport.checks.map((check) => check.id))
    expect(vkIds.has('links.openLink.tryInstantView')).toBe(false)
    expect(vkIds.has('haptics.impact.disableVibrationFallback')).toBe(false)
  })

  it('marks capabilities pending before the bridge is ready', () => {
    const report = buildVerificationReport(snapshot({ ready: false, status: 'connecting', platform: null }), [])
    expect(report.capabilities.storage).toBe('pending')
    expect(report.checks.every((check) => check.disposition === 'pending')).toBe(true)
  })

  it('reports fullscreen as present, absent or pending in the typed capability map', () => {
    const present = buildVerificationReport(
      snapshot({ supports: (name) => name === 'links' || name === 'fullscreen' }),
      [],
    )
    expect(present.capabilities.fullscreen).toBe('yes')
    expect(present.capabilities.viewport).toBe('no')

    const absent = buildVerificationReport(snapshot(), [])
    expect(absent.capabilities.fullscreen).toBe('no')

    const pending = buildVerificationReport(snapshot({ ready: false, status: 'connecting', platform: null }), [])
    expect(pending.capabilities.fullscreen).toBe('pending')
    expect(FEATURE_NAMES).toContain('fullscreen')
  })
})

describe('collectVerificationReport', () => {
  it('probes supported storage and leaves phone for a person', async () => {
    const report = await collectVerificationReport(snapshot(), { storage: memory() })
    expect(report.checks.find((check) => check.id === 'storage.roundTrip')?.disposition).toBe('probed')
    expect(report.checks.find((check) => check.id === 'phone.request')?.disposition).toBe('needs-human')
    expect(report.log.some((line) => line.startsWith('[probed] storage.roundTrip'))).toBe(true)
  })
})
