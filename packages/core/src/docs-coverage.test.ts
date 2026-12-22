import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import * as core from './index'

const API_DOC = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/api.md')

describe('docs/api.md coverage', () => {
  it('mentions every value export of @unibridge/core', () => {
    const doc = readFileSync(API_DOC, 'utf8')
    const missing = Object.keys(core).filter((name) => !doc.includes(name))
    expect(missing).toEqual([])
  })

  it('documents the implemented helper and mock signatures', () => {
    const doc = readFileSync(API_DOC, 'utf8')
    expect(doc).toContain('resolveThemeCssNames(platform, options?)')
    expect(doc).toContain('readCssSafeArea(win?)')
    expect(doc).toContain(
      'createMockBridge({ platform, host?, launch?, colorScheme?, themeColors?, safeArea?, features?, bridge? })',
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
  })
})
