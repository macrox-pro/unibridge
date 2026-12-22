// Verifies the platform-specific build variants of the playground: every variant must
// contain the code of its platforms and none of the code of the other platforms.
// Run `yarn build:apps` first. Silent on success; prints every violation on failure.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = join(root, 'apps/playground/dist')

/** Strings that only exist in the code of one platform family. */
const MARKERS = {
  telegram: 'telegram.org/js/telegram-web-app.js',
  max: 'st.max.ru/js/max-web-app.js',
  'vk-family': 'VKWebAppInit',
}

/** Host preview ships in every production playground variant. */
const REQUIRED = ['unibridge-mock-host-marker']

const EXPECTED = {
  all: ['telegram', 'max', 'vk-family'],
  telegram: ['telegram'],
  max: ['max'],
  vk: ['vk-family'],
}

function readAll(dir) {
  let text = ''
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) text += readAll(path)
    else if (path.endsWith('.js')) text += readFileSync(path, 'utf8')
  }
  return text
}

const failures = []
for (const [variant, expected] of Object.entries(EXPECTED)) {
  const dir = join(distRoot, variant)
  if (!existsSync(dir)) {
    failures.push(`${variant}: missing ${dir} (run "yarn build:apps")`)
    continue
  }
  const code = readAll(dir)
  for (const [family, marker] of Object.entries(MARKERS)) {
    const present = code.includes(marker)
    const wanted = expected.includes(family)
    if (present && !wanted) failures.push(`${variant}: contains ${family} code ("${marker}") but must not`)
    if (!present && wanted) failures.push(`${variant}: is missing ${family} code ("${marker}")`)
  }
  for (const marker of REQUIRED) {
    if (!code.includes(marker)) failures.push(`${variant}: is missing host-preview mock marker ("${marker}")`)
  }
}

if (failures.length > 0) {
  console.error(`Bundle check failed:\n${failures.map((line) => `  - ${line}`).join('\n')}`)
  process.exit(1)
}
