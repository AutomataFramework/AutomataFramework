import { expect, test, type Page } from '@playwright/test'
import { readPng } from '../../../src/bake/read.ts'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildLibrary } from '../../../../../scripts/preview.ts'
import { renderLaunchOptions } from '../../../../../scripts/chromium-3d.ts'

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(180000)

async function library(page: Page, visit: () => Promise<void>) {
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
    await page.goto('http://localhost/hd2d/?cold')
    await expect(page.locator('canvas')).toHaveAttribute('data-look', 'vintage', { timeout: 60000 })
    await visit()
    expect(errors).toEqual([])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

test('A-25k turn through the night library and switch from Vintage to Modern', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await library(page, async () => {
    const canvas = page.locator('canvas')
    const first = await canvas.screenshot()
    await page.keyboard.press('ArrowRight')
    await expect(canvas).toHaveAttribute('data-angle', '0.25')
    const moved = await canvas.screenshot()
    expect(moved.equals(first)).toBe(false)
    await canvas.tap()
    await expect(canvas).toHaveAttribute('data-look', 'modern')
    expect((await canvas.screenshot()).equals(moved)).toBe(false)
  })
})

const leather = (red: number, green: number, blue: number) => red > 150 && green < 110 && blue < 80

test.describe('mobile library', () => {
  const portrait = { width: 390, height: 844 }
  test.use({ isMobile: true, deviceScaleFactor: 2, viewport: portrait })

  test('A-25k frame both figures on load and after each rotation', async ({ page }) => {
    const canvas = page.locator('canvas')
    async function checkFrame({ width, height }: typeof portrait) {
      await expect.poll(() => canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
      await expect(canvas).toHaveJSProperty('width', width * 2)
      await expect(canvas).toHaveJSProperty('height', height * 2)
      expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)
      const picture = readPng(await page.screenshot({ scale: 'css' }))
      // At both orientations the hats and boots sit at nearly the same offsets from centre.
      function patch(x: number, y: number, matches: (red: number, green: number, blue: number) => boolean) {
        for (let row = y - 5; row <= y + 5; row++)
          for (let column = x - 5; column <= x + 5; column++) {
            const start = 3 * ((height / 2 + row) * width + width / 2 + column)
            if (matches(picture.rgb[start]!, picture.rgb[start + 1]!, picture.rgb[start + 2]!)) return true
          }
        return false
      }
      expect(
        patch(-67, -62, (red, green, blue) => red > 210 && green < 115 && blue < 75),
        'courier cap',
      ).toBe(true)
      expect(
        patch(56, -87, (red, green, blue) => red > 140 && blue > 155 && green < blue),
        'keeper hat',
      ).toBe(true)
      expect(patch(-73, 116, leather), 'courier boots').toBe(true)
      expect(patch(86, 105, leather), 'keeper boots').toBe(true)
    }
    await library(page, async () => {
      await checkFrame(portrait)
      const landscape = { width: 844, height: 390 }
      await page.setViewportSize(landscape)
      await checkFrame(landscape)
      await page.setViewportSize(portrait)
      await checkFrame(portrait)
    })
  })
})
