import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildHarbour } from '../../../../../scripts/preview.ts'
import { renderLaunchOptions } from '../../../../../scripts/chromium-3d.ts'
import { readPng } from '../../../src/bake/read.ts'

const desktop = { width: 1280, height: 720 }
const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
test.use({
  viewport: desktop,
  isMobile: false,
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(180000)

async function harbour(page: Page, visit: () => Promise<void>, quality = 'medium', effect = '') {
  const folder = mkdtempSync(join(tmpdir(), 'harbour-'))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  try {
    await buildHarbour(folder)
    await page.route('http://localhost/lit2d/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )
    await page.goto('http://localhost/lit2d/?cold&quality=' + quality + '&effect=' + effect)
    await expect(page.locator('canvas')).toHaveAttribute('data-quality', quality, { timeout: 60000 })
    await visit()
    expect(errors).toEqual([])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

async function picture(page: Page) {
  return readPng(await page.screenshot({ scale: 'css' }))
}

function pixel({ width, height, rgb }: ReturnType<typeof readPng>, x: number, y: number) {
  const scale = Math.min(width, height) / 180
  const column = Math.round(width / 2 + (x - 90) * scale)
  const row = Math.round(height / 2 + (y - 90) * scale)
  const start = (row * width + column) * 3
  return Array.from(rgb.slice(start, start + 3))
}

async function framed(page: Page) {
  await expect
    .poll(async () => {
      const frame = await picture(page)
      return {
        moon: pixel(frame, 44, 34)[1]! > 190,
        beacon: pixel(frame, 115, 52)[1]! > 190,
        roof: pixel(frame, 119, 32)[0]! > 210,
        path: pixel(frame, 69, 165)[0]! > 220,
      }
    })
    .toEqual({ moon: true, beacon: true, roof: true, path: true })
}

for (const quality of ['medium', 'low'])
  test('A-25c switch the lighthouse and reflected light at ' + quality, async ({ page }) => {
    await harbour(
      page,
      async () => {
        await framed(page)
        const first = await picture(page)
        await page.keyboard.press('Space')
        await expect.poll(async () => pixel(await picture(page), 115, 52)[1]).toBeLessThan(110)
        const wall = pixel(first, 115, 68)[1]!
        await expect.poll(async () => pixel(await picture(page), 115, 68)[1]).toBeLessThan(wall - 30)
        await page.keyboard.press('Space')
        const restored = async () => Buffer.from((await picture(page)).rgb).equals(first.rgb)
        await expect.poll(restored).toBe(true)
        await page.keyboard.press('b')
        const reflected = pixel(first, 113, 55)[0]!
        await expect.poll(async () => pixel(await picture(page), 113, 55)[0]).toBeLessThan(reflected - 30)
        await page.keyboard.press('b')
        await expect.poll(restored).toBe(true)
      },
      quality,
    )
  })

test('A-25i the gull casts a sharp shadow without painting a bird', async ({ page }) => {
  await harbour(
    page,
    async () => {
      await framed(page)
      const before = await picture(page)
      const wing = pixel(before, 108, 94)[0]!
      expect(wing).toBeLessThan(100)
      expect(pixel(before, 108, 96)[0]).toBeGreaterThan(150)
      await page.keyboard.press('o')
      await expect.poll(async () => pixel(await picture(page), 108, 94)[0]).toBeGreaterThan(150)
      await page.keyboard.press('o')
      await expect.poll(async () => pixel(await picture(page), 108, 94)[0]).toBe(wing)
    },
    'medium',
    'shadow',
  )
})

async function checkFrame(page: Page, { width, height }: typeof portrait) {
  const canvas = page.locator('canvas')
  await expect.poll(() => canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
  await expect(canvas).toHaveJSProperty('width', width * 2)
  await expect(canvas).toHaveJSProperty('height', height * 2)
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)
  await framed(page)
}

test.describe('mobile harbour', () => {
  test.use({ isMobile: true, deviceScaleFactor: 2, viewport: portrait })

  test('A-25c keep the whole harbour framed through a round trip from portrait', async ({ page }) => {
    await harbour(page, async () => {
      await checkFrame(page, portrait)
      await page.setViewportSize(landscape)
      await checkFrame(page, landscape)
      await page.setViewportSize(portrait)
      await checkFrame(page, portrait)
    })
  })

  test('A-25c frame a landscape load and turn to portrait', async ({ page }) => {
    await page.setViewportSize(landscape)
    await harbour(page, async () => {
      await checkFrame(page, landscape)
      await page.setViewportSize(portrait)
      await checkFrame(page, portrait)
    })
  })

  test.describe('high density', () => {
    test.use({ deviceScaleFactor: 3 })
    test('A-25c cap the phone backing buffer at twice the viewport', async ({ page }) => {
      await harbour(page, () => checkFrame(page, portrait))
    })
  })
})
