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
    __ubBoot?: { loading: boolean; consoleBeforeReady: boolean }
  }
}

const mocks = [
  { query: 'telegram', platform: 'telegram', expectLocation: true, mainMode: 'native' },
  { query: 'vk', platform: 'vk', expectLocation: true, mainMode: 'fallback' },
  { query: 'ok', platform: 'vk', expectLocation: false, mainMode: 'fallback' },
  { query: 'max', platform: 'max', expectLocation: false, mainMode: 'fallback' },
] as const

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

test('shows a connecting spinner and hides the console until the bridge is ready', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = { loading: false, consoleBeforeReady: false }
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

  const boot = await page.evaluate(() => window.__ubBoot)
  expect(boot?.loading, 'connecting UI appeared before ready').toBe(true)
  expect(boot?.consoleBeforeReady, 'console stayed hidden until ready').toBe(false)
})

test('mock=fail shows the connection error instead of the console', async ({ page }) => {
  await page.goto('/?mock=fail', { waitUntil: 'networkidle' })
  const error = page.getByTestId('bridge-error')
  await expect(error).toBeVisible()
  await expect(error).toContainText('platform_not_detected')
  await expect(page.getByTestId('bridge-loading')).toHaveCount(0)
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
