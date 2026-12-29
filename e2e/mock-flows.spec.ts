import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { test, expect, type Page } from '@playwright/test'

function fillOf(el: HTMLElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d context missing')
  ctx.fillStyle = getComputedStyle(el).backgroundColor
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return { r, g, b }
}

declare global {
  interface Window {
    __ubBoot?: {
      loading: boolean
      consoleBeforeReady: boolean
      pendingPanel: boolean
      valuesBeforeReady: boolean
    }
    __setFullscreenMode?: (mode: 'null' | 'invalid' | 'target') => void
  }
}

const mocks = [
  { query: 'telegram', platform: 'telegram', expectLocation: true, mainMode: 'native' },
  { query: 'vk', platform: 'vk', expectLocation: true, mainMode: 'fallback' },
  { query: 'ok', platform: 'vk', expectLocation: false, mainMode: 'fallback' },
  { query: 'max', platform: 'max', expectLocation: false, mainMode: 'fallback' },
] as const

async function saveEvidence(page: Page, name: string): Promise<void> {
  const dir = process.env.PLAYGROUND_EVIDENCE_DIR
  if (!dir) return
  mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true })
}

async function openPlayground(page: Page, query: string): Promise<void> {
  await page.goto(`/${query}`, { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
}

async function installFullscreenFixture(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let mode: 'null' | 'invalid' | 'target' = 'null'
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
      configurable: true,
      get: () => true,
    })
    Object.defineProperty(Document.prototype, 'fullscreenElement', {
      configurable: true,
      get() {
        if (mode === 'target') return document.documentElement
        if (mode === 'invalid') return 'invalid' as unknown as Element
        return null
      },
    })
    window.__setFullscreenMode = (next) => {
      mode = next
      document.dispatchEvent(new Event('fullscreenchange'))
    }
  })
}

async function expectReadOnlyPanel(page: Page): Promise<void> {
  const panel = page.getByTestId('presentation-panel')
  await expect(panel).toBeVisible()
  await expect(page.locator('#viewport-fullscreen')).toBeVisible()
  await expect(panel.getByRole('button')).toHaveCount(0)
  await expect(panel.getByRole('link')).toHaveCount(0)
  await expect(panel.locator('input, select, textarea')).toHaveCount(0)
  const text = await panel.innerText()
  expect(text, 'panel makes no keyboard claim').not.toMatch(/keyboard/i)
}

for (const mock of mocks) {
  test(`mock=${mock.query} shows launch, capabilities, and control modes`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.goto(`/?mock=${mock.query}`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('status')).toContainText(`platform: ${mock.platform}`)
    await expect(page.getByTestId('status')).toContainText('status: ready')

    const launch = page.getByTestId('launch')
    await expect(launch).toContainText(`"platform": "${mock.platform}"`)
    if (mock.query === 'ok') {
      await expect(launch).toContainText('"client": "ok"')
    }

    await expect(page.getByRole('heading', { name: 'User' })).toHaveCount(0)
    const session = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Session' }) })
    const plaque = session.getByTestId('launch-user')
    await expect(plaque).toBeVisible()
    await expect(page.getByTestId('launch-user-avatar')).toBeVisible()
    await expect(page.getByTestId('launch-user-id')).toHaveText('mock-user')
    await expect(page.getByTestId('copy-user-id')).toBeVisible()
    await expect(page.getByTestId('launch-user-name')).toHaveText('Mock')
    await expect(plaque).not.toContainText('lastName')
    await expect(plaque).not.toContainText('username')
    await expect(plaque).not.toContainText('languageCode')
    await expect(plaque).not.toContainText('photoUrl')

    const caps = page.getByTestId('capabilities')
    if (mock.expectLocation) {
      await expect(caps).toContainText('location: yes')
    } else {
      await expect(caps).toContainText('location: no')
    }

    await expect(page.getByTestId('controls-mode')).toContainText(`main=${mock.mainMode}/hidden`)
    await expect(page.getByTestId('fallback-main')).toHaveCount(0)

    await page.getByRole('button', { name: 'Toggle main button' }).click()
    await expect(page.getByTestId('controls-mode')).toContainText(`main=${mock.mainMode}/visible`)

    if (mock.mainMode === 'fallback') {
      await expect(page.getByTestId('fallback-main')).toBeVisible()
      await page.getByTestId('fallback-main').click()
      await expect(page.getByTestId('log')).toContainText('[ok] mainButton pressed')
    } else {
      await expect(page.getByTestId('fallback-main')).toHaveCount(0)
      await page.getByRole('button', { name: 'Ready' }).click()
      await expect(page.getByTestId('log')).toContainText('[ok] lifecycle.ready')
    }

    expect(errors, errors.join('\n')).toEqual([])
  })
}

test('telegram preview shows read-only viewport and host-shell fullscreen snapshots', async ({ page }) => {
  await openPlayground(page, '?mock=telegram')

  const panel = page.getByTestId('presentation-panel')
  await expect(panel).toBeVisible()
  const viewport = panel.getByTestId('viewport-tile')
  await expect(viewport).toHaveAttribute('data-state', 'known')
  await expect(viewport.getByTestId('viewport-value')).toHaveText('390 × 844 CSS px')

  const fullscreen = panel.getByTestId('fullscreen-tile')
  await expect(fullscreen).toHaveAttribute('data-state', 'known')
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('false')
  await expect(fullscreen.getByTestId('fullscreen-scope')).toHaveText('scope: host-shell')

  await expect(page.getByTestId('capabilities')).toContainText('viewport: yes')
  await expect(page.getByTestId('capabilities')).toContainText('fullscreen: yes')
  await expectReadOnlyPanel(page)
  await saveEvidence(page, 'state-telegram-known')
})

test('vk preview reports host-placement fullscreen scope', async ({ page }) => {
  await openPlayground(page, '?mock=vk')

  const panel = page.getByTestId('presentation-panel')
  await expect(panel.getByTestId('viewport-value')).toHaveText('390 × 844 CSS px')
  await expect(panel.getByTestId('fullscreen-value')).toHaveText('false')
  await expect(panel.getByTestId('fullscreen-scope')).toHaveText('scope: host-placement')
  await expectReadOnlyPanel(page)
})

test('browser preview updates the viewport reading on resize', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await openPlayground(page, '')

  const panel = page.getByTestId('presentation-panel')
  await expect(panel.getByTestId('viewport-value')).toHaveText('1024 × 800 CSS px')
  await expect(panel.getByTestId('fullscreen-value')).toHaveText('false')
  await expect(panel.getByTestId('fullscreen-scope')).toHaveText('scope: document-target')

  await page.setViewportSize({ width: 900, height: 700 })
  await expect(panel.getByTestId('viewport-value')).toHaveText('900 × 700 CSS px')
  await expectReadOnlyPanel(page)
  await saveEvidence(page, 'state-browser-resized')
})

test('mock preview deep link lands on the viewport and fullscreen panel', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.goto('/?mock=telegram#viewport-fullscreen', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
  await expect(page.getByTestId('presentation-panel')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const target = document.querySelector('#viewport-fullscreen')
        if (!(target instanceof HTMLElement)) return null
        return { top: Math.round(target.getBoundingClientRect().top), hash: window.location.hash }
      }),
    )
    .toMatchObject({ hash: '#viewport-fullscreen' })
  const position = await page.evaluate(() => {
    const target = document.querySelector('#viewport-fullscreen')
    return target instanceof HTMLElement ? Math.round(target.getBoundingClientRect().top) : null
  })
  expect(position, 'deep link scrolls the panel into view').not.toBeNull()
  expect(position!, 'panel top is near the viewport top').toBeGreaterThanOrEqual(0)
  expect(position!, 'panel top is near the viewport top').toBeLessThanOrEqual(120)
})

test('browser document-target fullscreen reports false, true, false, then unknown', async ({ page }) => {
  await installFullscreenFixture(page)
  await openPlayground(page, '')

  const fullscreen = page.getByTestId('fullscreen-tile')
  await expect(fullscreen).toHaveAttribute('data-state', 'known')
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('false')
  await expect(fullscreen.getByTestId('fullscreen-scope')).toHaveText('scope: document-target')

  await page.evaluate(() => window.__setFullscreenMode?.('target'))
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('true')
  await expect(fullscreen.getByTestId('fullscreen-scope')).toHaveText('scope: document-target')

  await page.evaluate(() => window.__setFullscreenMode?.('null'))
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('false')

  await page.evaluate(() => window.__setFullscreenMode?.('invalid'))
  await expect(fullscreen).toHaveAttribute('data-state', 'unknown')
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('Unknown')
  await expect(page.getByTestId('fullscreen-scope')).toHaveCount(0)
  await expect(page.getByTestId('capabilities')).toContainText('fullscreen: yes')
  await expectReadOnlyPanel(page)
  await saveEvidence(page, 'state-fullscreen-unknown')
})

test('browser without a fullscreen source shows unsupported, distinct from unknown', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
      configurable: true,
      get: () => false,
    })
  })
  await openPlayground(page, '')

  await expect(page.getByTestId('viewport-tile')).toHaveAttribute('data-state', 'known')
  const fullscreen = page.getByTestId('fullscreen-tile')
  await expect(fullscreen).toHaveAttribute('data-state', 'unsupported')
  await expect(fullscreen.getByTestId('fullscreen-value')).toHaveText('Unsupported')
  await expect(fullscreen).not.toContainText('Unknown')
  await expect(page.getByTestId('fullscreen-scope')).toHaveCount(0)
  await expect(page.getByTestId('capabilities')).toContainText('fullscreen: no')
  await expectReadOnlyPanel(page)
  await saveEvidence(page, 'state-fullscreen-unsupported')
})

test('browser viewport without usable dimensions shows unknown', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      get: () => undefined,
    })
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      get: () => 0,
    })
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      get: () => 0,
    })
  })
  await openPlayground(page, '')

  const viewport = page.getByTestId('viewport-tile')
  await expect(viewport).toHaveAttribute('data-state', 'unknown')
  await expect(viewport.getByTestId('viewport-value')).toHaveText('Unknown')
  await expect(page.getByTestId('capabilities')).toContainText('viewport: yes')
  await expectReadOnlyPanel(page)
})

test('plain browser has no mini-app user', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('platform: browser')
  await expect(page.getByTestId('status')).toContainText('status: ready')
  await expect(page.getByRole('heading', { name: 'Session' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'User' })).toHaveCount(0)
  await expect(page.getByTestId('launch-user')).toHaveText('There is no mini-app user.')
  await expect(page.getByTestId('launch-user-avatar')).toHaveCount(0)
  await expect(page.getByTestId('launch-user-id')).toHaveCount(0)
  await expect(page.getByTestId('copy-user-id')).toHaveCount(0)
  await expect(page.getByTestId('launch')).not.toContainText('"user"')
  await expect(page.getByTestId('host-switcher')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Preview host' })).toBeVisible()
  const previewCard = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Preview host' }) })
  const sessionCard = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Session' }) })
  await expect(previewCard).toBeVisible()
  await expect(sessionCard).toBeVisible()
  expect(
    await previewCard.evaluate((preview) => preview.nextElementSibling?.querySelector('h2')?.textContent ?? ''),
    'Preview host card is immediately before Session',
  ).toBe('Session')
  await expect(page.getByTestId('playground-docs-links')).toContainText('Docs')
  await expect(page.getByTestId('playground-docs-links')).toContainText('Capability matrix')
  await expect(page.getByTestId('playground-docs-links')).toContainText('Manual verification')
  await expect(page.getByTestId('playground-docs-links')).toContainText('GitHub')
})

test('mock=browser has no mini-app user', async ({ page }) => {
  await page.goto('/?mock=browser', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('platform: browser')
  await expect(page.getByTestId('launch-user')).toHaveText('There is no mini-app user.')
  await expect(page.getByTestId('launch')).not.toContainText('"user"')
})

test('unknown mock warns and falls through to browser', async ({ page }) => {
  await page.goto('/?mock=nope', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('mock-warning')).toContainText('Unknown mock host "nope"')
  await expect(page.getByTestId('status')).toContainText('platform: browser')
  await expect(page.getByTestId('launch-user')).toHaveText('There is no mini-app user.')
})

test('host switcher opens the telegram mock', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.getByTestId('host-switcher').selectOption('telegram')
  await expect(page).toHaveURL(/mock=telegram/)
  await expect(page.getByTestId('status')).toContainText('platform: telegram')
  await expect(page.getByTestId('capabilities')).toContainText('phone: yes')
  await expect(page.getByTestId('capabilities')).toContainText('qr: yes')
  await expect(page.getByRole('heading', { name: 'Preview host' })).toBeVisible()
})

test('a Telegram launch hash ignores mock preview', async ({ page }) => {
  await page.goto('/?mock=telegram#tgWebAppPlatform=web', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('host-switcher')).toHaveCount(0)
  await expect(page.getByTestId('launch-user-id')).toHaveCount(0)
  await expect(page.locator('[data-testid="status"], [data-testid="bridge-error"]')).toBeVisible()
})

test('mock=telegram copies the launch user id', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('launch-user-id')).toContainText('mock-user')
  await page.getByTestId('copy-user-id').click()
  await expect(page.getByTestId('log')).toContainText('[ok] copy user id')
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('mock-user')
})

test('mock=telegram publishes host theme colors as CSS variables', async ({ page }) => {
  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
  const background = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--ub-theme-background').trim(),
  )
  expect(background, 'the host palette reaches the document as --ub-theme-*').not.toBe('')
})

test('mock=telegram storage rows set, get, and remove the demo key', async ({ page }) => {
  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
  const row = page.getByTestId('storage-row-storage')
  await row.getByRole('button', { name: 'Set' }).click()
  await expect(page.getByTestId('log')).toContainText('[detail] storage.set wrote')
  await row.getByRole('button', { name: 'Get' }).click()
  await expect(page.getByTestId('log')).toContainText('[detail] storage.get read')
  await row.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('log')).toContainText('[detail] storage.remove')
})

test('mock=vk back button fallback logs each press', async ({ page }) => {
  await page.goto('/?mock=vk', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
  await expect(page.getByTestId('fallback-back')).toHaveCount(0)
  await page.getByRole('button', { name: 'Toggle back button' }).click()
  await expect(page.getByTestId('fallback-back')).toBeVisible()
  await page.getByTestId('fallback-back').click()
  await expect(page.getByTestId('log')).toContainText('[ok] backButton pressed (#1)')
  await page.getByTestId('fallback-back').click()
  await expect(page.getByTestId('log')).toContainText('[ok] backButton pressed (#2)')
  await page.getByRole('button', { name: 'Toggle back button' }).click()
  await expect(page.getByTestId('fallback-back')).toHaveCount(0)
})

test('mock=vk fallback dialog resolves alert and confirm', async ({ page }) => {
  await page.goto('/?mock=vk', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')

  await page.getByRole('button', { name: 'Dialog alert' }).click()
  const dialog = page.getByTestId('fallback-dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('UNIBRIDGE alert')
  await dialog.getByRole('button', { name: 'OK' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('log')).toContainText('[ok] dialog.alert')

  await page.getByRole('button', { name: 'Dialog confirm' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'OK' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('log')).toContainText('dialog.confirm → false')

  await page.getByRole('button', { name: 'Dialog show (destructive)' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Choose an action')
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  const destructive = dialog.getByTestId('dialog-destructive')
  await expect(cancel).toBeVisible()
  await expect(destructive).toHaveText('Delete')
  const cancelFill = await cancel.evaluate(fillOf)
  const destructiveFill = await destructive.evaluate(fillOf)
  expect(destructiveFill, 'destructive button has a red fill').not.toEqual(cancelFill)
  expect(destructiveFill.r, 'destructive fill red channel').toBeGreaterThan(destructiveFill.g + 40)
  expect(destructiveFill.r, 'destructive fill red channel').toBeGreaterThan(destructiveFill.b + 40)
  await cancel.click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('log')).toContainText('dialog.show → cancel')
})

test('shows a connecting spinner and idles the snapshots until the bridge is ready', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = {
      loading: false,
      consoleBeforeReady: false,
      pendingPanel: false,
      valuesBeforeReady: false,
    }
    window.__ubBoot = seen
    const record = () => {
      if (document.querySelector('[data-testid="bridge-loading"], #boot-loading')) seen.loading = true
      const ready = document.querySelector('[data-testid="status"]')?.textContent?.includes('status: ready')
      if (
        !ready &&
        document.querySelector('[data-testid="launch"], [data-testid="launch-user"], [data-testid="launch-user-id"]')
      ) {
        seen.consoleBeforeReady = true
      }
      if (
        document.querySelector('[data-testid="viewport-tile"][data-state="pending"]') &&
        document.querySelector('[data-testid="fullscreen-tile"][data-state="pending"]')
      ) {
        seen.pendingPanel = true
      }
      if (!ready) {
        const viewportValue = document.querySelector('[data-testid="viewport-value"]')?.textContent?.trim()
        const fullscreenValue = document.querySelector('[data-testid="fullscreen-value"]')?.textContent?.trim()
        if ((viewportValue && viewportValue !== 'Pending') || (fullscreenValue && fullscreenValue !== 'Pending')) {
          seen.valuesBeforeReady = true
        }
      }
    }
    const start = () => {
      record()
      new MutationObserver(record).observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    }
    if (document.documentElement) start()
    else document.addEventListener('DOMContentLoaded', start)
  })

  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('status')).toContainText('status: ready')
  await expect(page.getByTestId('bridge-loading')).toHaveCount(0)
  await expect(page.getByTestId('launch')).toBeVisible()
  await expect(page.getByTestId('viewport-value')).toHaveText('390 × 844 CSS px')

  const boot = await page.evaluate(() => window.__ubBoot)
  expect(boot?.loading, 'connecting UI appeared before ready').toBe(true)
  expect(boot?.consoleBeforeReady, 'console stayed hidden until ready').toBe(false)
  expect(boot?.pendingPanel, 'pending panel appeared before ready').toBe(true)
  expect(boot?.valuesBeforeReady, 'snapshot values stayed pending until ready').toBe(false)
})

test('mock=fail shows the connection error instead of the console', async ({ page }) => {
  await page.goto('/?mock=fail', { waitUntil: 'networkidle' })
  const error = page.getByTestId('bridge-error')
  await expect(error).toBeVisible()
  await expect(error).toContainText('platform_not_detected')
  await expect(page.getByTestId('bridge-loading')).toHaveCount(0)
  await expect(page.getByTestId('presentation-panel')).toHaveCount(0)
  await expect(page.getByTestId('launch')).toHaveCount(0)
  await expect(page.getByTestId('status')).toHaveCount(0)
})

async function expectFooterAtViewportBottom(page: Page) {
  const frame = page.locator('.min-h-dvh').first()
  await expect(frame).toBeVisible()
  const footer = page.getByTestId('playground-docs-links')
  await expect(footer).toBeVisible()
  const metrics = await page.evaluate(() => {
    const root = document.querySelector('.min-h-dvh')
    const docs = document.querySelector('[data-testid="playground-docs-links"]')
    if (!(root instanceof HTMLElement) || !(docs instanceof HTMLElement)) {
      throw new Error('page frame or docs footer missing')
    }
    const rootBox = root.getBoundingClientRect()
    const footerBox = docs.getBoundingClientRect()
    const style = getComputedStyle(docs)
    return {
      viewport: window.innerHeight,
      rootHeight: rootBox.height,
      footerBottom: footerBox.bottom,
      borderTop: Number.parseFloat(style.borderTopWidth),
      paddingTop: Number.parseFloat(style.paddingTop),
    }
  })
  expect(metrics.rootHeight, 'page fills the viewport').toBeGreaterThanOrEqual(metrics.viewport - 1)
  expect(metrics.footerBottom, 'footer sits at the viewport bottom on a short page').toBeGreaterThan(
    metrics.viewport - 48,
  )
  expect(metrics.borderTop, 'footer is visually separated from the content').toBeGreaterThan(0)
  expect(metrics.paddingTop, 'footer has space above its links').toBeGreaterThan(0)
}

test('short page keeps the docs footer at the viewport bottom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1200 })
  await page.goto('/?mock=fail', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('bridge-error')).toBeVisible()
  await expectFooterAtViewportBottom(page)
})

test('narrow viewport keeps the docs footer at the bottom and visually distinct', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?mock=fail', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('bridge-error')).toBeVisible()
  await expectFooterAtViewportBottom(page)
})

test('mock=telegram collect report probes storage and leaves location for a person', async ({ page }) => {
  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await page.getByTestId('collect-report').click()
  const report = page.getByTestId('report')
  await expect(report).toContainText('"kind": "unibridge-verification"')
  await expect(report).toContainText('"id": "storage.roundTrip", "disposition": "probed"')
  await expect(report).toContainText('"id": "phone.request", "disposition": "needs-human"')
  await expect(report).toContainText('"id": "location.get", "disposition": "needs-human"')
  await expect(page.getByTestId('log')).toContainText('[probed] storage.roundTrip')
  await expect(page).toHaveURL(/mock=telegram/)
})

const LAYOUT_WIDTHS = [
  { width: 375, label: 'narrow mobile' },
  { width: 767, label: 'below desktop breakpoint' },
  { width: 768, label: 'tablet' },
  { width: 1024, label: 'desktop' },
  { width: 1440, label: 'wide desktop' },
] as const

const SECTION_ORDER = [
  'Preview host',
  'Session',
  'Viewport & fullscreen',
  'Theme colors',
  'Capabilities',
  'Host controls',
  'Actions',
  'Result log',
  'Verification report',
] as const

interface LayoutBox {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}

interface LayoutLabel extends LayoutBox {
  text: string
  scrollWidth: number
  clientWidth: number
  textOverflow: string
}

interface LayoutTile {
  box: LayoutBox
  labels: LayoutLabel[]
}

interface LayoutMetrics {
  innerWidth: number
  innerHeight: number
  docScrollWidth: number
  bodyScrollWidth: number
  offenders: Array<{ tag: string; testId: string | null; left: number; right: number }>
  sections: Array<LayoutBox & { title: string }>
  capabilities: LayoutTile[]
  theme: LayoutTile[]
  mobileFooter: { display: string; position: string; bottom: number; visible: boolean } | null
}

function expectNear(actual: number, expected: number, label: string, tolerance = 1): void {
  expect(Math.abs(actual - expected), `${label} (${actual} vs ${expected})`).toBeLessThanOrEqual(tolerance)
}

function assertReadableTiles(gridName: string, tiles: LayoutTile[]): void {
  expect(tiles.length, `${gridName} tile count`).toBeGreaterThanOrEqual(15)
  const trackWidth = tiles[0]?.box.width ?? 0
  for (const tile of tiles) {
    expect(tile.box.width, `${gridName} tile width`).toBeGreaterThanOrEqual(180)
    expectNear(tile.box.width, trackWidth, `${gridName} equal track widths`)
    expect(tile.labels.length, `${gridName} labels`).toBeGreaterThan(0)
    for (const label of tile.labels) {
      expect(label.text.length, `${gridName} label text`).toBeGreaterThan(0)
      expect(label.scrollWidth, `${gridName} "${label.text}" fits horizontally`).toBeLessThanOrEqual(
        label.clientWidth + 1,
      )
      expect(label.textOverflow, `${gridName} "${label.text}" is not ellipsized`).not.toBe('ellipsis')
      expect(label.clientWidth, `${gridName} "${label.text}" readable width`).toBeGreaterThanOrEqual(120)
      expect(label.left, `${gridName} "${label.text}" left inside tile`).toBeGreaterThanOrEqual(tile.box.left - 0.5)
      expect(label.right, `${gridName} "${label.text}" right inside tile`).toBeLessThanOrEqual(tile.box.right + 0.5)
      expect(label.top, `${gridName} "${label.text}" top inside tile`).toBeGreaterThanOrEqual(tile.box.top - 0.5)
      expect(label.bottom, `${gridName} "${label.text}" bottom inside tile`).toBeLessThanOrEqual(tile.box.bottom + 0.5)
    }
  }

  const rows: LayoutTile[][] = []
  for (const tile of tiles) {
    const row = rows.find((candidate) => Math.abs(candidate[0]!.box.top - tile.box.top) <= 1)
    if (row) row.push(tile)
    else rows.push([tile])
  }
  for (const row of rows) {
    const top = row[0]!.box.top
    const height = row[0]!.box.height
    for (const tile of row) {
      expectNear(tile.box.top, top, `${gridName} row top`)
      expectNear(tile.box.height, height, `${gridName} row height`)
    }
    const ordered = row.toSorted((a, b) => a.box.left - b.box.left)
    for (let index = 1; index < ordered.length; index += 1) {
      expect(ordered[index]!.box.left, `${gridName} tiles in a row do not overlap`).toBeGreaterThanOrEqual(
        ordered[index - 1]!.box.right - 0.5,
      )
    }
  }

  const columns: LayoutTile[][] = []
  for (const tile of tiles) {
    const column = columns.find((candidate) => Math.abs(candidate[0]!.box.left - tile.box.left) <= 1)
    if (column) column.push(tile)
    else columns.push([tile])
  }
  for (const column of columns) {
    const left = column[0]!.box.left
    const width = column[0]!.box.width
    for (const tile of column) {
      expectNear(tile.box.left, left, `${gridName} column left`)
      expectNear(tile.box.width, width, `${gridName} column width`)
    }
  }
}

for (const { width, label: viewportLabel } of LAYOUT_WIDTHS) {
  test(`playground layout at ${width}px (${viewportLabel}) stays aligned, readable, and free of horizontal overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('status')).toContainText('status: ready')
    await expect(page.getByTestId('theme-colors')).toBeVisible()
    await expect(page.getByTestId('capability-tile').first()).toBeVisible()
    await expect(page.getByTestId('presentation-panel')).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))

    const metrics: LayoutMetrics = await page.evaluate(() => {
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- page.evaluate serializes this into the browser.
      const round = (value: number) => Math.round(value * 10) / 10
      const boxOf = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return {
          left: round(rect.left),
          right: round(rect.right),
          top: round(rect.top),
          bottom: round(rect.bottom),
          width: round(rect.width),
          height: round(rect.height),
        }
      }
      const labelOf = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return {
          text: element.textContent?.trim() ?? '',
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          textOverflow: getComputedStyle(element).textOverflow,
          left: round(rect.left),
          right: round(rect.right),
          top: round(rect.top),
          bottom: round(rect.bottom),
          width: round(rect.width),
          height: round(rect.height),
        }
      }
      const sections = [...document.querySelectorAll('section')].map((element) => ({
        title: element.querySelector('h2')?.textContent?.trim() ?? '',
        ...boxOf(element),
      }))
      const capabilities = [...document.querySelectorAll('[data-testid="capability-tile"]')].map((element) => ({
        box: boxOf(element),
        labels: [...element.querySelectorAll('[data-testid="capability-label"]')].map(labelOf),
      }))
      const theme = [...document.querySelectorAll('[data-testid="theme-tile"]')].map((element) => ({
        box: boxOf(element),
        labels: ['theme-name', 'theme-value', 'theme-var'].flatMap((testId) =>
          [...element.querySelectorAll(`[data-testid="${testId}"]`)].map(labelOf),
        ),
      }))
      const offenders = [...document.querySelectorAll('body *')]
        .flatMap((element) => {
          const style = getComputedStyle(element)
          if (style.display === 'none' || style.visibility === 'hidden') return []
          const rect = element.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) return []
          if (rect.right <= window.innerWidth + 1 && rect.left >= -1) return []
          return [
            {
              tag: element.tagName.toLowerCase(),
              testId: element.getAttribute('data-testid'),
              left: round(rect.left),
              right: round(rect.right),
            },
          ]
        })
        .slice(0, 8)
      const footerElement = document.querySelector('[data-testid="mobile-report-footer"]')
      let mobileFooter: LayoutMetrics['mobileFooter'] = null
      if (footerElement) {
        const rect = footerElement.getBoundingClientRect()
        const style = getComputedStyle(footerElement)
        mobileFooter = {
          display: style.display,
          position: style.position,
          bottom: round(rect.bottom),
          visible: style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
        }
      }
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        docScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        offenders,
        sections,
        capabilities,
        theme,
        mobileFooter,
      }
    })

    expect(metrics.innerWidth).toBe(width)
    expect(metrics.innerHeight).toBe(900)
    expect(metrics.sections.map((section) => section.title)).toEqual([...SECTION_ORDER])
    expect(metrics.docScrollWidth, 'document has no horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth)
    expect(metrics.bodyScrollWidth, 'body has no horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth)
    expect(metrics.offenders, 'no visible element extends past the viewport').toEqual([])
    for (const section of metrics.sections) {
      expect(section.left, `${section.title} left edge`).toBeGreaterThanOrEqual(-1)
      expect(section.right, `${section.title} right edge`).toBeLessThanOrEqual(width + 1)
    }

    assertReadableTiles('capabilities', metrics.capabilities)
    assertReadableTiles('theme colors', metrics.theme)
    const labels = [...metrics.capabilities, ...metrics.theme].flatMap((tile) => tile.labels.map((entry) => entry.text))
    expect(labels).toContain('--ub-theme-secondary-background')
    expect(labels).toContain('closingConfirmation: yes')

    const byTitle = new Map(metrics.sections.map((section) => [section.title, section]))
    const section = (title: string) => {
      const found = byTitle.get(title)
      if (!found) throw new Error(`missing section: ${title}`)
      return found
    }

    if (width < 768) {
      const first = section('Preview host')
      for (const item of metrics.sections) {
        expectNear(item.left, first.left, `${item.title} single-column left`)
        expectNear(item.right, first.right, `${item.title} single-column right`)
      }
      for (let index = 1; index < metrics.sections.length; index += 1) {
        expect(
          metrics.sections[index]!.top,
          `${metrics.sections[index]!.title} stacks below the previous card`,
        ).toBeGreaterThanOrEqual(metrics.sections[index - 1]!.bottom - 1)
      }
      expect(metrics.mobileFooter, 'mobile report footer exists').not.toBeNull()
      expect(metrics.mobileFooter?.visible, 'mobile report footer is visible').toBe(true)
      expect(metrics.mobileFooter?.position, 'mobile report footer is sticky').toBe('sticky')
      expectNear(metrics.mobileFooter!.bottom, 900, 'mobile report footer sits at the viewport bottom', 1)
    } else {
      const sidebar = ['Preview host', 'Session', 'Viewport & fullscreen', 'Theme colors', 'Capabilities'].map(section)
      const content = ['Host controls', 'Actions', 'Result log', 'Verification report'].map(section)
      for (const card of sidebar) {
        expectNear(card.left, sidebar[0]!.left, `${card.title} sidebar edge`)
        expectNear(card.right, sidebar[0]!.right, `${card.title} sidebar edge`)
      }
      for (const card of content) {
        expectNear(card.left, content[0]!.left, `${card.title} content edge`)
        expectNear(card.right, content[0]!.right, `${card.title} content edge`)
      }
      expectNear(sidebar[0]!.top, content[0]!.top, 'sidebar and content start on the same row')
      expect(sidebar[0]!.right, 'sidebar and content do not overlap').toBeLessThanOrEqual(content[0]!.left)
      if (width >= 1024) {
        expect(content[0]!.width, 'content column is wider than the sidebar on desktop').toBeGreaterThan(
          sidebar[0]!.width,
        )
      }
      for (let index = 1; index < content.length; index += 1) {
        expect(
          content[index]!.top,
          `${content[index]!.title} stacks below the previous content card`,
        ).toBeGreaterThanOrEqual(content[index - 1]!.bottom - 1)
      }
      expect(metrics.mobileFooter?.visible ?? false, 'desktop hides the mobile report footer').toBe(false)
    }

    const dir = process.env.PLAYGROUND_EVIDENCE_DIR
    if (dir) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, `layout-${width}.json`), JSON.stringify(metrics, null, 2))
      await saveEvidence(page, `layout-${width}`)
    }
  })
}
