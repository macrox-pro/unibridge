import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { test, expect } from '@playwright/test'

const distRoot = new URL('../apps/playground/dist', import.meta.url).pathname
const variants = ['all', 'telegram', 'vk', 'max'] as const

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function serveDir(dir: string, port: number): Promise<Server> {
  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0] || '/'
    const relative = urlPath === '/' ? '/index.html' : urlPath
    const file = join(dir, relative)
    if (!file.startsWith(dir) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404)
      res.end('missing')
      return
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  return new Promise((resolve, reject) => {
    server.listen(port, '127.0.0.1', () => resolve(server))
    server.on('error', reject)
  })
}

for (const [index, variant] of variants.entries()) {
  test(`built ${variant} boots without page/console errors`, async ({ browser }) => {
    const port = 4180 + index
    const dir = join(distRoot, variant)
    expect(existsSync(join(dir, 'index.html')), `${variant} dist missing`).toBe(true)
    const server = await serveDir(dir, port)
    const page = await browser.newPage()
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('status')).toBeVisible()
    await expect(page.getByTestId('status')).toContainText('platform: browser')
    await expect(page.getByRole('heading', { name: 'User' })).toHaveCount(0)
    await expect(page.getByTestId('launch-user')).toHaveText('There is no mini-app user.')
    await expect(page.getByTestId('launch-user-avatar')).toHaveCount(0)
    await expect(page.getByTestId('copy-user-id')).toHaveCount(0)
    await expect(page.getByTestId('host-switcher')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Preview host' })).toBeVisible()
    await expect(page.getByTestId('playground-docs-links')).toContainText('GitHub')
    await expect(page).toHaveTitle('UNIBRIDGE PLAYGROUND')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('UNIBRIDGE PLAYGROUND')
    await expect(page.locator('.brand-wordmark-uni')).toHaveCSS('font-weight', '700')
    await expect(page.locator('.brand-wordmark-bridge')).toHaveCSS('font-weight', '200')
    await expect(page.locator('.brand-wordmark-suffix')).toHaveCSS('font-weight', '200')
    await expect(page.locator('.brand-wordmark-suffix')).toHaveText('PLAYGROUND')
    const interFaces = await page.evaluate(async () => {
      await document.fonts.load('200 48px Inter')
      await document.fonts.load('300 48px Inter')
      await document.fonts.load('400 48px Inter')
      await document.fonts.load('700 48px Inter')
      await document.fonts.ready
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas 2d context missing')
      const width = (weight: number) => {
        ctx.font = `${weight} 48px Inter`
        return ctx.measureText('BRIDGE').width
      }
      return {
        extraLight: document.fonts.check('200 16px Inter'),
        light: document.fonts.check('300 16px Inter'),
        regular: document.fonts.check('400 16px Inter'),
        bold: document.fonts.check('700 16px Inter'),
        w200: width(200),
        w300: width(300),
        w400: width(400),
        w700: width(700),
      }
    })
    expect(interFaces.extraLight, `${variant} Inter 200 available`).toBe(true)
    expect(interFaces.light, `${variant} Inter 300 available`).toBe(true)
    expect(interFaces.regular, `${variant} Inter 400 available`).toBe(true)
    expect(interFaces.bold, `${variant} Inter 700 available`).toBe(true)
    // 200 must be a real ExtraLight face, not a fallback to 300/400.
    expect(interFaces.w200, `${variant} Inter 200 distinct from 300`).not.toBe(interFaces.w300)
    expect(interFaces.w200, `${variant} Inter 200 distinct from 400`).not.toBe(interFaces.w400)
    expect(interFaces.w200, `${variant} Inter 200 narrower than 300`).toBeLessThan(interFaces.w300)
    expect(interFaces.w400, `${variant} Inter 400 narrower than 700`).toBeLessThan(interFaces.w700)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'UNIBRIDGE PLAYGROUND')
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', 'UNIBRIDGE PLAYGROUND')
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(manifestHref, `${variant} missing link[rel=manifest]`).toBeTruthy()
    const manifestUrl = new URL(manifestHref!, `http://127.0.0.1:${port}/`)
    const manifestResponse = await page.request.get(manifestUrl.toString())
    expect(manifestResponse.status(), `${variant} manifest HTTP status`).toBe(200)
    const manifest = (await manifestResponse.json()) as { name?: string }
    expect(manifest.name, `${variant} PWA name`).toBe('UNIBRIDGE PLAYGROUND')
    expect(errors, errors.join('\n')).toEqual([])
    await page.close()
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  })
}

test('built all accepts mock=telegram and ignores it on a Telegram hash', async ({ browser }) => {
  const port = 4184
  const dir = join(distRoot, 'all')
  expect(existsSync(join(dir, 'index.html')), 'all dist missing').toBe(true)
  const server = await serveDir(dir, port)
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${port}/?mock=telegram`, { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('platform: telegram')
  await expect(page.getByTestId('host-switcher')).toBeVisible()
  await expect(page.getByTestId('capabilities')).toContainText('phone: yes')
  await page.close()

  // Hash-only changes do not reload the boot path, so open a fresh page.
  const hostPage = await browser.newPage()
  await hostPage.goto(`http://127.0.0.1:${port}/?mock=telegram#tgWebAppPlatform=web`, { waitUntil: 'networkidle' })
  await expect(hostPage.getByTestId('host-switcher')).toHaveCount(0)
  await expect(hostPage.getByTestId('launch-user-id')).toHaveCount(0)
  await expect(hostPage.locator('[data-testid="status"], [data-testid="bridge-error"]')).toBeVisible()
  await hostPage.close()
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
})
