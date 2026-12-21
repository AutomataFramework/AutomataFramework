import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Stage3D, Targets3D } from '@automataframework/3d'
import { buildSeams } from '../../../../scripts/preview.ts'

test.use({
  browserName: 'chromium',
  hasTouch: true,
  deviceScaleFactor: 1,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
let folder: string
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'seams-'))
  await buildSeams(folder)
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})

async function wings() {
  const { read, stage, tag } = (
    globalThis as typeof globalThis & {
      __automata3D: { read(): Promise<Targets3D>; stage: Stage3D; tag: { mask: number } }
    }
  )['__automata3D']
  const { owner, colour, width, height } = await read()
  const canvas = stage.canvas.getBoundingClientRect()
  const boxes = Array.from(document.querySelectorAll('button, .words-chip'), (element) =>
    element.getBoundingClientRect(),
  )
  const dark: number[] = []
  let covered = 0
  let warm = 0,
    cool = 0,
    top = Infinity,
    bottom = 0
  for (const [index, value] of owner.entries())
    if (value === 7) {
      if (colour[index * 4]! > colour[index * 4 + 2]!) warm++
      else cool++
      const row = Math.floor(index / width)
      if (colour[index * 4]! + colour[index * 4 + 1]! + colour[index * 4 + 2]! < 210) dark.push(row)
      const x = canvas.left + (((index % width) + 0.5) * canvas.width) / width
      const y = canvas.top + ((row + 0.5) * canvas.height) / height
      if (boxes.some((box) => box.left <= x && x < box.right && box.top <= y && y < box.bottom)) covered++
      top = Math.min(row, top)
      bottom = Math.max(row, bottom)
    }
  const middle = (top + bottom) / 2
  return {
    spots: dark.some((row) => row < middle),
    bands: dark.some((row) => row > middle),
    calls: stage.stats().calls.figure3D,
    mask: tag.mask,
    warm,
    cool,
    covered,
    height: bottom - top,
    backend: stage.rendererName3D(),
  }
}
for (const backend of ['webgl2', 'webgpu'])
  for (const [width, height] of [
    [1280, 720],
    [1080, 810],
    [810, 1080],
    [640, 360],
    [360, 640],
  ] as const)
    test(`RST-121 Morph changes the wings on ${backend} at ${width}x${height}`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await page.setViewportSize({ width, height })
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.route('http://localhost/seams/**', (route) =>
        route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
      )
      await page.goto('http://localhost/seams/')
      const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
      await button(/^(Tap|Click) to try$/).tap()
      await button('Start').tap()
      const chip = page.locator('.hud .words-chip')
      const morph = button('Morph')
      async function check(phase: string, marks = 'Both', mask = 7) {
        await expect(chip).toHaveText(['Wings: ' + phase, 'Trim: ' + marks])
        await expect(morph).toBeVisible()
        const hud = (await chip.first().boundingBox())!,
          control = (await morph.boundingBox())!
        expect(hud.y + hud.height).toBeLessThan(control.y)
        expect(control.x + control.width).toBeLessThanOrEqual(width)
        expect(control.y + control.height).toBeLessThanOrEqual(height)
        const pixels = await page.evaluate(wings)
        expect(pixels.backend).toBe(backend)
        if (process.env.SEAMS_SHOTS)
          await page.screenshot({
            path: join(process.env.SEAMS_SHOTS, `${backend}-${width}x${height}-${phase}-${marks}.png`),
          })
        expect(pixels.covered).toBe(0)
        expect(pixels.mask).toBe(mask)
        expect(pixels.calls).toBe(marks === 'Both' ? 3 : marks === 'None' ? 1 : 2)
        if (phase === 'Moon') {
          expect(pixels.spots).toBe(Boolean(mask & 2))
          expect(pixels.bands).toBe(Boolean(mask & 4))
        }
        return pixels
      }
      const before = await check('Sun')
      await morph.tap()
      const after = await check('Moon')
      expect(before.warm).toBeGreaterThan(1000)
      expect(after.cool).toBeGreaterThan(1000)
      expect(after.height).toBeGreaterThan(before.height * 1.15)
      await button('Trim').tap()
      await check('Moon', 'None', 1)
      await button('Trim').tap()
      await check('Moon')
      await button('Swap').tap()
      await check('Moon', 'Spots', 3)
      await button('Swap').tap()
      await check('Moon', 'Bands', 5)
      await page.keyboard.press('KeyM')
      await expect(chip.first()).toHaveText('Wings: Sun')
      expect(errors).toEqual([])
    })

for (const backend of ['webgl2', 'webgpu']) {
  test('Modern draws Paper Wings and tracks layers on ' + backend, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.setViewportSize({ width: 640, height: 480 })
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.route('http://localhost/seams/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )
    await page.goto('http://localhost/seams/?look=modern')
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    await button(/^(Tap|Click) to try$/).tap()
    await button('Start').tap()
    await expect(button('Trim')).toBeVisible()
    const before = await page.evaluate(wings)
    expect(before.backend).toBe(backend)
    expect(before.warm).toBeGreaterThan(1000)
    expect(before.mask).toBe(7)
    await button('Trim').tap()
    await expect.poll(() => page.evaluate(wings)).toMatchObject({ mask: 1, calls: 1 })
    await button('Morph').tap()
    await expect.poll(async () => (await page.evaluate(wings)).cool).toBeGreaterThan(1000)
    expect(errors).toEqual([])
  })
}
