#!/usr/bin/env node
// Publishes every public package once. Safe to re-run after a partial failure: a package whose
// version is already on npm is skipped, so only what is missing is published.
// Usage: node scripts/publish-packages.mjs [--dry-run]
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dryRun = process.argv.includes('--dry-run')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packages = ['core', 'react', 'vue', 'signed-payload']

/** `npm view` answers for public packages without authentication. */
function isPublished(name, version) {
  const result = spawnSync('npm', ['view', `${name}@${version}`, 'version'], { encoding: 'utf8' })
  return result.status === 0 && result.stdout.trim() === version
}

function publish(name) {
  const result = spawnSync('yarn', ['workspace', name, 'npm', 'publish', '--access', 'public'], {
    cwd: root,
    stdio: 'inherit',
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

for (const dir of packages) {
  const pkg = JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'))
  const target = `${pkg.name}@${pkg.version}`

  if (pkg.private) {
    console.log(`skip ${target} (private)`)
    continue
  }
  if (isPublished(pkg.name, pkg.version)) {
    console.log(`skip ${target} (already published)`)
    continue
  }
  if (dryRun) {
    console.log(`publish ${target} (dry run)`)
    continue
  }

  publish(pkg.name)
  console.log(`published ${target}`)
}
