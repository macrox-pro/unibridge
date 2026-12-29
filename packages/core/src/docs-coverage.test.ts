import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import * as core from './index'

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs')
const DOCS_EXCLUDES = JSON.parse(readFileSync(resolve(DOCS, '.vitepress/docs-excludes.json'), 'utf8')) as {
  internalDirectories: string[]
  internalFiles: string[]
}
const API_FILES = [
  'api.md',
  'api/core.md',
  'api/features.md',
  'api/react.md',
  'api/vue.md',
  'api/signed-payload.md',
] as const
const INTERNAL_DOC_REFERENCE_PATTERNS = [
  /\bADR\s+\d{4}\b/,
  /docs\/(?:decisions|plans|agents)\//,
  /(?:AGENTS|PROGRESS|CONCEPTION|ARCHITECTURE)\.md/,
  /(?:packages|apps)\/[^/\s`]+\/src\//,
  /(?:scripts|\.github)\/[^\s`)]+/,
  /github\.com\/macrox-pro\/unibridge\/blob\//,
]

function readApiDocs(): string {
  return API_FILES.map((file) => readFileSync(resolve(DOCS, file), 'utf8')).join('\n')
}

function readPublishedDocs(directory = DOCS, prefix = ''): Array<{ file: string; content: string }> {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = prefix ? `${prefix}/${entry.name}` : entry.name
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) {
      if (prefix === '' && DOCS_EXCLUDES.internalDirectories.includes(entry.name)) return []
      return readPublishedDocs(path, file)
    }
    if (!entry.isFile() || !file.endsWith('.md') || DOCS_EXCLUDES.internalFiles.includes(file)) return []
    return [{ file, content: readFileSync(path, 'utf8') }]
  })
}

describe('docs API coverage', () => {
  it('keeps the split API reference file list unique and complete', () => {
    expect(new Set(API_FILES).size).toBe(API_FILES.length)
    const excludedPaths = [...DOCS_EXCLUDES.internalDirectories, ...DOCS_EXCLUDES.internalFiles]
    expect(new Set(excludedPaths).size).toBe(excludedPaths.length)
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
    expect(doc).toContain('BridgeTimeouts')
    expect(doc).toContain('`timeouts`')
    expect(doc).toContain('sdkLoadMs')
    expect(doc).toContain('fullscreenTransitionMs')
    expect(doc).toContain('default `15000`')
    expect(doc).toContain('default `10000`')
    expect(doc).toContain('`request()` and `exit()` are optional')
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
    expect(doc).toContain('exit()')
    expect(doc).toContain('user gesture')
  })

  it('keeps published docs free of repository-only references', () => {
    const found = readPublishedDocs().flatMap(({ file, content }) => {
      return INTERNAL_DOC_REFERENCE_PATTERNS.flatMap((pattern) => {
        const match = content.match(pattern)
        return match ? [`${file}: ${match[0]}`] : []
      })
    })
    expect(found).toEqual([])
  })
})
