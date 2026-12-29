import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import * as core from './index'

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs')
const API_FILES = [
  'api.md',
  'api/core.md',
  'api/features.md',
  'api/react.md',
  'api/vue.md',
  'api/signed-payload.md',
] as const

function readApiDocs(): string {
  return API_FILES.map((file) => readFileSync(resolve(DOCS, file), 'utf8')).join('\n')
}

describe('docs API coverage', () => {
  it('keeps the split API reference files', () => {
    const missing = API_FILES.filter((file) => !existsSync(resolve(DOCS, file)))
    expect(missing).toEqual([])
  })

  it('mentions every value export of @unibridge/core', () => {
    const doc = readApiDocs()
    const missing = Object.keys(core).filter((name) => !doc.includes(name))
    expect(missing).toEqual([])
  })

  it('documents the implemented helper and mock signatures', () => {
    const doc = readApiDocs()
    expect(doc).toContain('resolveThemeCssNames(platform, options?)')
    expect(doc).toContain('readCssSafeArea(win?)')
    expect(doc).toContain(
      'createMockBridge({ platform, host?, launch?, colorScheme?, themeColors?, safeArea?, viewport?, fullscreen?, features?, bridge? })',
    )
    expect(doc).not.toContain('resolveThemeCssNames(slot')
    expect(doc).not.toContain('readCssSafeArea(element')
    expect(doc).not.toContain('query?')
    expect(doc).toContain('NativeMap` values are `unknown`')
    expect(doc).toContain('`maxKeys` and `maxTotalBytes` are recorded')
    expect(doc).toContain('QrScanOptions')
    expect(doc).toContain('ShareRequest')
    expect(doc).toContain('HapticOptions')
    expect(doc).toContain('OpenLinkOptions')
    expect(doc).toContain('assertDialog')
    expect(doc).toContain('does not throw')
    expect(doc).toContain('readBrowserViewport(win?)')
    expect(doc).toContain('resolveViewport({ override, host, browser })')
    expect(doc).toContain('ViewportSnapshot')
    expect(doc).toContain('useViewport')
    expect(doc).toContain('viewport?')
    expect(doc).toContain('keyboard')
    expect(doc).toContain('fullscreen')
    expect(doc).toContain('FeatureMap.fullscreen')
    expect(doc).toContain('FullscreenSnapshot')
    expect(doc).toContain('FullscreenFeature')
    expect(doc).toContain('FullscreenOptions')
    expect(doc).toContain('request?(): Promise<void>')
    expect(doc).toContain('exit?(): Promise<void>')
    expect(doc).toContain('host-shell')
    expect(doc).toContain('host-placement')
    expect(doc).toContain('document-target')
    expect(doc).toContain('host-first')
    expect(doc).toContain('host-only')
    expect(doc).toContain('browser-only')
    expect(doc).toContain('resolveBrowserTarget')
    expect(doc).toContain('resolveBrowserTarget(document)')
    expect(doc).toContain('useFullscreen')
    expect(doc).toContain('fullscreen?')
    expect(doc).toContain('MockNative')
    expect(doc).toContain('publishFullscreen')
    expect(doc).toContain('document.fullscreenElement')
    expect(doc).toContain('fullscreen.request()')
    expect(doc).toContain('fullscreen.exit()')
    expect(doc).toContain('user gesture')
    expect(doc).toContain('0011-fullscreen-control.md')
  })
})
