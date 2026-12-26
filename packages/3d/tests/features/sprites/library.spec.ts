import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildLibrary } from '../../../../../scripts/preview.ts'
import { chromium3DLaunchOptions } from '../../../../../scripts/chromium-3d.ts'

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
test('A-25k turn through the night library and switch from Vintage to Modern', async ({ page }) => {
  test.setTimeout(180000)
  const folder = mkdtempSync(join(tmpdir(), 'library-'))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  try {
    await buildLibrary(folder)
    await page.route('http://localhost/hd2d/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(6) || 'index.html') }),
    )
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('http://localhost/hd2d/?cold')
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-look', 'vintage', { timeout: 60000 })
    const first = await canvas.screenshot()
    await page.keyboard.press('ArrowRight')
    await expect(canvas).toHaveAttribute('data-angle', '0.25')
    const moved = await canvas.screenshot()
    expect(moved.equals(first)).toBe(false)
    await canvas.tap()
    await expect(canvas).toHaveAttribute('data-look', 'modern')
    expect((await canvas.screenshot()).equals(moved)).toBe(false)
    expect(errors).toEqual([])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
