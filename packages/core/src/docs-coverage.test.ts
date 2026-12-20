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
})
