import { rmSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
for (const dir of ['packages/core', 'packages/react', 'apps/playground']) {
  rmSync(join(root, dir, 'dist'), { recursive: true, force: true })
}
console.log('Removed build output (dist) from all workspaces.')
