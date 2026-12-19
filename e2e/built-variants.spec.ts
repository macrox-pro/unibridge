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
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(manifestHref, `${variant} missing link[rel=manifest]`).toBeTruthy()
    const manifestUrl = new URL(manifestHref!, `http://127.0.0.1:${port}/`)
    const manifestResponse = await page.request.get(manifestUrl.toString())
    expect(manifestResponse.status(), `${variant} manifest HTTP status`).toBe(200)
    expect(errors, errors.join('\n')).toEqual([])
    await page.close()
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  })
}
