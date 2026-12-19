import { test, expect } from '@playwright/test'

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

test('mock=telegram collect report probes storage and leaves location for a person', async ({ page }) => {
  await page.goto('/?mock=telegram', { waitUntil: 'networkidle' })
  await page.getByTestId('collect-report').click()
  const report = page.getByTestId('report')
  await expect(report).toContainText('"kind": "unibridge-verification"')
  await expect(report).toContainText('"id": "storage.roundTrip", "disposition": "probed"')
  await expect(report).toContainText('"id": "phone.request", "disposition": "unsupported"')
  await expect(report).toContainText('"id": "location.get", "disposition": "needs-human"')
  await expect(page.getByTestId('log')).toContainText('[probed] storage.roundTrip')
  await expect(page).toHaveURL(/mock=telegram/)
})
