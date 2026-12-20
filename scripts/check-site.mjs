#!/usr/bin/env node
/**
 * Fail when the first page makes the browser preload more JS than its budget. Anything a theme
 * imports eagerly is preloaded by every page: `vitepress-plugin-mermaid` once put 2.2 MB in 45
 * files there and doubled the time to first paint.
 *
 * Usage: node scripts/check-site.mjs [siteDir]   (default: site/)
 */
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

/** Uncompressed JS that `index.html` may load (entry script and modulepreload links). */
const BUDGET = 320 * 1024

const siteDir = resolve(process.argv[2] ?? 'site')
const html = readFileSync(resolve(siteDir, 'index.html'), 'utf8')
const files = [...new Set([...html.matchAll(/\/assets\/([^"']+\.js)/g)].map((match) => match[1]))]
const bytes = files.reduce((sum, file) => sum + statSync(resolve(siteDir, 'assets', file)).size, 0)
const kb = (size) => `${Math.round(size / 1024)} KB`

console.log(`first page loads ${kb(bytes)} of JS in ${files.length} files (budget ${kb(BUDGET)})`)
if (bytes > BUDGET) {
  console.error('site budget exceeded: load heavy libraries with a dynamic import, not from the theme entry')
  process.exit(1)
}
