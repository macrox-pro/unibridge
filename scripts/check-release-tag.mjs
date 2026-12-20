#!/usr/bin/env node
// Ensures every public package version matches the git tag (vX.Y.Z).
// Usage: node scripts/check-release-tag.mjs v0.1.0
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const tag = process.argv[2] ?? process.env.GITHUB_REF_NAME
if (!tag || !/^v\d+\.\d+\.\d+$/.test(tag)) {
  console.error(`Expected a semver tag like v1.2.3, got: ${tag ?? '(missing)'}`)
  process.exit(1)
}

const version = tag.slice(1)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packages = [
  'packages/core/package.json',
  'packages/react/package.json',
  'packages/vue/package.json',
  'packages/signed-payload/package.json',
]

let failed = false
for (const relative of packages) {
  const pkg = JSON.parse(readFileSync(join(root, relative), 'utf8'))
  if (pkg.private) continue
  if (pkg.version !== version) {
    console.error(`${pkg.name}: package.json version is ${pkg.version}, tag is ${tag}`)
    failed = true
  } else {
    console.log(`${pkg.name}@${pkg.version} matches ${tag}`)
  }
}

if (failed) process.exit(1)
