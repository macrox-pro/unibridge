#!/usr/bin/env node
/**
 * Build the GitHub Pages artifact:
 *   site/                 ← VitePress docs (base `${siteBase}`)
 *   site/playground/      ← playground `all` variant (base `${siteBase}playground/`)
 *
 * `UNIBRIDGE_SITE_BASE` overrides the path prefix (default: the repository name). The Pages
 * workflow derives it from the repository, so forks publish under their own name.
 * Playground has no client-side router; SPA 404.html fallback is N/A (see docs/release.md).
 * `scripts/check-site.mjs` keeps the first page inside its JS preload budget.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const siteDir = resolve(root, 'site')
const playgroundIndex = resolve(siteDir, 'playground', 'index.html')
/** Path prefix of the published site; VitePress and the playground build must agree on it. */
const siteBase = process.env.UNIBRIDGE_SITE_BASE ?? '/unibridge/'

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

rmSync(siteDir, { recursive: true, force: true })

run('yarn', ['docs:build'], { UNIBRIDGE_SITE_BASE: siteBase })
run('node', ['scripts/check-site.mjs', siteDir])
run('yarn', ['workspace', '@unibridge/playground', 'run', 'build:pages'], {
  UNIBRIDGE_PLAYGROUND_BASE: `${siteBase}playground/`,
})

if (!existsSync(resolve(siteDir, 'index.html'))) {
  console.error('pages build failed: site/index.html missing')
  process.exit(1)
}
if (!existsSync(playgroundIndex)) {
  console.error('pages build failed: site/playground/index.html missing')
  process.exit(1)
}

console.log('pages artifact ready at site/ (docs + playground)')
