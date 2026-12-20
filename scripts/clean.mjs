#!/usr/bin/env node
// Removes the build output (dist) of every workspace. Silent on nothing to do.
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const removed = []
for (const group of ['packages', 'apps']) {
  const groupDir = join(root, group)
  if (!existsSync(groupDir)) continue
  for (const name of readdirSync(groupDir, { withFileTypes: true })) {
    if (!name.isDirectory()) continue
    const dist = join(groupDir, name.name, 'dist')
    if (!existsSync(dist)) continue
    rmSync(dist, { recursive: true, force: true })
    removed.push(`${group}/${name.name}`)
  }
}

console.log(
  removed.length > 0
    ? `Removed build output (dist) from ${removed.length} workspace(s): ${removed.join(', ')}`
    : 'No build output (dist) to remove.',
)
