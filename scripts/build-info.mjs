/**
 * Identity of a site build: package version, commit, build time. VitePress shows it in the nav
 * and writes it to `site/build.json`; the Pages workflow passes `GITHUB_SHA`.
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function buildInfo(root) {
  return {
    // The public packages move together (docs/release.md), so core's version is the site's.
    version: JSON.parse(readFileSync(resolve(root, 'packages/core/package.json'), 'utf8')).version,
    commit: process.env.GITHUB_SHA || localHead(root),
    builtAt: new Date().toISOString(),
  }
}

function localHead(root) {
  try {
    return execSync('git rev-parse HEAD', {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return 'unknown'
  }
}
