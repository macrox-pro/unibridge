#!/usr/bin/env node
/**
 * Build the GitHub Pages artifact:
 *   site/                 ← VitePress docs (base /unibridge/)
 *   site/playground/      ← playground `all` variant (base /unibridge/playground/)
 *
 * Playground has no client-side router; SPA 404.html fallback is N/A (see docs/release.md).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const siteDir = resolve(root, 'site')
const playgroundIndex = resolve(siteDir, 'playground', 'index.html')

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

run('yarn', ['docs:build'])
run('yarn', ['workspace', '@unibridge/playground', 'run', 'build:pages'], {
  UNIBRIDGE_PLAYGROUND_BASE: '/unibridge/playground/',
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
