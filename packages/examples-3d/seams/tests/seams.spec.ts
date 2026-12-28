import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Stage3D, Targets } from '@automataframework/3d'
import { buildSeams } from '../../../../scripts/preview.ts'

test.setTimeout(180000)
test.use({
  hasTouch: true,
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'seams-'))
  await buildSeams(folder)
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})

async function start(page: Page, backend: string, width: number, height: number, query = '') {
  await limitExtensions(page)
  page.setDefaultTimeout(60000)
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
  await page.goto('http://localhost/seams/' + query)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await button(/^(Tap|Click) to try$/).tap()
  await button('Start').tap()
  return { errors, button }
}

async function wings() {
  const { read, stage, tag } = (
    globalThis as typeof globalThis & {
      __automata3D: { read(): Promise<Targets>; stage: Stage3D; tag: { mask: number; paints: number } }
    }
  )['__automata3D']
  await read()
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
    triangles: stage.trace3D().reduce((sum, node) => sum + node.triangles, 0),
    look: stage.look3D(),
    mask: tag.mask,
    paints: tag.paints,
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
      const { errors, button } = await start(page, backend, width, height)
      const chip = page.locator('.hud .words-chip')
      const morph = button('Morph')
      let tint = 'Off'
      let paints = 0
      async function check(phase: string, marks = 'Both', mask = 7) {
        await expect(chip).toHaveText(['Wings: ' + phase, 'Trim: ' + marks, 'Tint: ' + tint])
        await expect(morph).toBeVisible()
        const hud = (await chip.first().boundingBox())!,
          control = (await morph.boundingBox())!
        expect(hud.y + hud.height).toBeLessThan(control.y)
        expect(control.x + control.width).toBeLessThanOrEqual(width)
        expect(control.y + control.height).toBeLessThanOrEqual(height)
        const controls = await page.locator('button:visible, .hud .words-chip').evaluateAll((elements) =>
          elements.map((element) => {
            const { left, top, right, bottom, width: size, height: tall } = element.getBoundingClientRect()
            return {
              left,
              top,
              right,
              bottom,
              x: left + size / 2,
              y: top + tall / 2,
              radius: element.matches('button.pad') ? size / 2 : 0,
            }
          }),
        )
        for (const [index, box] of controls.entries()) {
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.top).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(width)
          expect(box.bottom).toBeLessThanOrEqual(height)
          for (const other of controls.slice(index + 1)) {
            if (box.radius && other.radius)
              expect(Math.hypot(box.x - other.x, box.y - other.y)).toBeGreaterThanOrEqual(box.radius + other.radius)
            else
              expect(
                box.right <= other.left ||
                  other.right <= box.left ||
                  box.bottom <= other.top ||
                  other.bottom <= box.top,
              ).toBe(true)
          }
        }
        const pixels = await page.evaluate(wings)
        expect(pixels.backend).toBe(backend)
        expect(pixels.look.lighting).toBe('retro')
        for (const passes of Object.values(pixels.look.passes)) expect(passes.bloom).toBe(0)
        if (process.env.SEAMS_SHOTS)
          await page.screenshot({
            path: join(process.env.SEAMS_SHOTS, `${backend}-${width}x${height}-${phase}-${marks}-${tint}.png`),
          })
        expect(pixels.covered).toBe(0)
        expect(pixels.paints).toBe(paints)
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
      paints++
      const after = await check('Moon')
      expect(before.warm).toBeGreaterThan(1000)
      expect(after.cool).toBeGreaterThan(1000)
      expect(after.height).toBeGreaterThan(before.height * 1.15)
      await button('Tint').tap()
      tint = 'On'
      paints += 3
      const tinted = await check('Moon')
      expect(tinted.warm).toBeGreaterThan(after.warm + 1000)
      await button('Trim').tap()
      await check('Moon', 'None', 1)
      await button('Trim').tap()
      await check('Moon')
      await button('Swap').tap()
      await check('Moon', 'Spots', 3)
      await button('Swap').tap()
      await check('Moon', 'Bands', 5)
      await morph.tap()
      paints++
      await check('Sun', 'Bands', 5)
      await button('Tint').tap()
      tint = 'Off'
      paints += 2
      await check('Sun', 'Bands', 5)
      await button('Trim').tap()
      await check('Sun', 'None', 1)
      await button('Trim').tap()
      paints++
      await check('Sun')
      await page.keyboard.press('KeyM')
      await expect(chip.first()).toHaveText('Wings: Moon')
      await page.keyboard.press('KeyT')
      await expect(chip.last()).toHaveText('Tint: On')
      const keyboard = await page.evaluate(wings)
      expect(keyboard.paints).toBe(paints + 4)
      expect(keyboard.warm).toBeGreaterThan(after.warm + 1000)
      expect(errors).toEqual([])
    })

for (const backend of ['webgl2', 'webgpu']) {
  test('external dust follows the wing change on ' + backend, async ({ page }) => {
    const { errors, button } = await start(page, backend, 640, 360, '?dust=1')
    const phase = page.locator('.hud .words-chip').first()
    await expect(phase).toHaveText('Wings: Sun')
    const sun = await page.evaluate(wings)
    expect(sun).toMatchObject({ backend, mask: 15, calls: 4 })
    await button('Morph').tap()
    await expect(phase).toHaveText('Wings: Moon')
    const moon = await page.evaluate(wings)
    // Masking keeps the fourth part registered but submits fewer splat quads.
    expect(moon.calls).toBe(4)
    expect(moon.triangles).toBeLessThan(sun.triangles)
    await button('Morph').tap()
    await expect(phase).toHaveText('Wings: Sun')
    expect((await page.evaluate(wings)).triangles).toBe(sun.triangles)
    expect(errors).toEqual([])
  })

  for (const look of ['plain', 'automata', 'modern'])
    test(look + ' recolours Paper Wings and tracks layers on ' + backend, async ({ page }) => {
      const { errors, button } = await start(page, backend, 640, 480, '?look=' + look)
      await expect(button('Trim')).toBeVisible()
      async function check(phase: string, tint: string, paints: number) {
        await expect(page.locator('.hud .words-chip')).toHaveText(['Wings: ' + phase, 'Trim: Both', 'Tint: ' + tint])
        const pixels = await page.evaluate(wings)
        expect(pixels).toMatchObject({ backend, mask: 7, calls: 3, paints, covered: 0 })
        return pixels
      }
      const sun = await check('Sun', 'Off', 0)
      expect(sun.warm).toBeGreaterThan(1000)
      await button('Tint').tap()
      const tintedSun = await check('Sun', 'On', 3)
      expect(tintedSun.cool).toBeGreaterThan(sun.cool + 1000)
      await button('Tint').tap()
      expect((await check('Sun', 'Off', 6)).warm).toBeGreaterThan(tintedSun.warm + 1000)
      await button('Morph').tap()
      const moon = await check('Moon', 'Off', 7)
      expect(moon.cool).toBeGreaterThan(sun.cool + 1000)
      await button('Tint').tap()
      const tintedMoon = await check('Moon', 'On', 10)
      expect(tintedMoon.warm).toBeGreaterThan(moon.warm + 1000)
      await button('Trim').tap()
      await expect.poll(() => page.evaluate(wings)).toMatchObject({ mask: 1, calls: 1, paints: 10 })
      await button('Morph').tap()
      await expect.poll(async () => (await page.evaluate(wings)).cool).toBeGreaterThan(1000)
      expect(errors).toEqual([])
    })
}
