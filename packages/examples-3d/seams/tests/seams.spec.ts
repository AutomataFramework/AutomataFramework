import { lining } from './lining.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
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
  if (new URLSearchParams(query).get('figure') === 'lining') {
    const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
    manifest.content.push({ id: 'lining', kind: 'figure3D', path: 'lining.json' })
    manifest.assets.push({ id: 'cloth', kind: 'model3D', role: 'figure', path: 'lining.glb' })
    await page.route('**/automata.json', (route) => route.fulfill({ json: manifest }))
    await page.route('**/lining.json', (route) =>
      route.fulfill({ json: { format: 2, id: 'lining', kind: 'figure3D', model: 'cloth', rig: { names: 'own' } } }),
    )
    await page.route('**/lining.glb', (route) => route.fulfill({ body: lining() }))
  }
  await page.goto('http://localhost/seams/' + query)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  async function play() {
    await button(/^(Tap|Click) to try$/).tap()
    await button('Start').tap()
  }
  await play()
  return { errors, button, play }
}

async function checkControls(page: Page, width: number, height: number) {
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
          box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top,
        ).toBe(true)
    }
  }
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
        await checkControls(page, width, height)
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

async function paperPixels() {
  const { read, stage } = (
    globalThis as typeof globalThis & { __automata3D: { read(): Promise<Targets>; stage: Stage3D } }
  )['__automata3D']
  await read()
  const { owner, width, height, colour } = await read()
  const canvas = stage.canvas.getBoundingClientRect()
  const controls = Array.from(document.querySelectorAll('button, .words-chip'), (element) =>
    element.getBoundingClientRect(),
  )
  let overlap = 0,
    greenLeft = 0,
    greenRight = 0
  let left = width,
    right = 0,
    top = height,
    bottom = 0
  for (const [index, id] of owner.entries())
    if (id === 7) {
      const x = index % width,
        y = Math.floor(index / width)
      const screenX = canvas.left + ((x + 0.5) * canvas.width) / width
      const screenY = canvas.top + ((y + 0.5) * canvas.height) / height
      if (
        controls.some((box) => screenX >= box.left && screenX < box.right && screenY >= box.top && screenY < box.bottom)
      )
        overlap++
      if (colour[4 * index + 1]! > colour[4 * index]! && colour[4 * index + 1]! > colour[4 * index + 2]!) {
        if (x < width / 2) greenLeft++
        else greenRight++
      }
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  function sample(u: number) {
    const offset = 4 * (Math.round((top + bottom) / 2) * width + Math.round(left + u * (right - left)))
    return Array.from(colour.slice(offset, offset + 3))
  }
  const strip = []
  for (let i = 1; i < 16; i++) strip.push(sample(i / 16))
  return {
    backend: stage.rendererName3D(),
    lighting: stage.look3D().lighting,
    span: right - left,
    overlap,
    greenLeft,
    greenRight,
    canvas: [canvas.left, canvas.top, canvas.width, canvas.height],
    clipped: left <= 0 || top <= 0 || right >= width - 1 || bottom >= height - 1,
    hole: sample(0.33),
    paint: sample(0.75),
    outside: sample(0.15),
    strip,
  }
}

for (const backend of ['webgl2', 'webgpu'])
  for (const look of ['vintage', 'modern'])
    for (const surface of ['mesh', 'splat'])
      test('paper overlays and lining on ' + surface + ' in ' + look + ' on ' + backend, async ({ page }) => {
        const { errors, button } = await start(page, backend, 640, 480, '?look=' + look + '&surface=' + surface)
        async function change(action: string, label: string) {
          await button(action).tap()
          await expect(page.locator('.hud .words-chip').filter({ hasText: label })).toBeVisible()
          return page.evaluate(paperPixels)
        }
        const base = await page.evaluate(paperPixels)
        expect(base.backend).toBe(backend)
        expect(base.lighting).toBe(look === 'vintage' ? 'retro' : 'physical')
        expect(base.span).toBeGreaterThan(100)
        expect(base.overlap).toBe(0)
        await checkControls(page, 640, 480)
        const stacked = await change('Tint', 'Tint: On')
        expect(stacked.outside).not.toEqual(base.outside)
        expect(stacked.outside[2]!).toBeGreaterThan(stacked.outside[0]!)
        const reversed = await change('Morph', 'Wings: Moon')
        expect(reversed.outside[0]!).toBeGreaterThan(reversed.outside[2]!)
        expect((await change('Morph', 'Wings: Sun')).strip).toEqual(stacked.strip)
        const patch = await change('Swap', 'Trim: Spots')
        expect(patch.paint[0]!).toBeGreaterThan(patch.paint[2]!)
        expect(patch.outside).toEqual(stacked.outside)
        expect(patch.hole).toEqual(stacked.hole)
        const torn = await change('Trim', 'Trim: None')
        expect(torn.hole[1]!).toBeGreaterThan(Math.max(torn.hole[0]!, torn.hole[2]!))
        expect(torn.strip.some(([r, g, b]) => r! > g! && r! > b!)).toBe(false)
        expect(torn.paint).toEqual(stacked.paint)
        expect((await page.evaluate(paperPixels)).strip).toEqual(torn.strip)
        expect((await change('Trim', 'Trim: Both')).strip).toEqual(stacked.strip)
        expect(errors).toEqual([])
      })

for (const backend of ['webgl2', 'webgpu']) {
  for (const surface of ['mesh', 'splat'])
    test('paper fills the screen clear of touch controls on ' + surface + ' with ' + backend, async ({ page }) => {
      const { errors, button, play } = await start(page, backend, 360, 640, '?surface=' + surface)
      async function checkLayout(standalone: boolean) {
        await button('Trim').tap()
        await expect(page.locator('.hud .words-chip').filter({ hasText: 'Trim: None' })).toBeVisible()
        async function checkFrame(width: number, height: number) {
          await page.setViewportSize({ width, height })
          const banner = width < 720 ? 96 : 64
          const canvas = standalone ? [0, 0, width, height] : [0, 52, width, height - 52 - banner]
          await expect
            .poll(() => page.evaluate(paperPixels))
            .toMatchObject({ backend, canvas, overlap: 0, clipped: false })
          await checkControls(page, width, height)
          const pixels = await page.evaluate(paperPixels)
          expect(pixels.span).toBeGreaterThan(100)
          expect(pixels.hole[1]!).toBeGreaterThan(Math.max(pixels.hole[0]!, pixels.hole[2]!))
        }
        await checkFrame(360, 640)
        await checkFrame(640, 360)
        await checkFrame(810, 1080)
        await checkFrame(1080, 810)
        await checkFrame(1280, 720)
      }
      await checkLayout(false)
      // A standalone game has the same touch controls but no page header or controls banner.
      const config = JSON.parse(readFileSync(join(folder, 'config/page.json'), 'utf8'))
      await page.route('**/config/page.json', (route) =>
        route.fulfill({ json: { ...config, topBar: undefined, controlsBanner: false } }),
      )
      await page.setViewportSize({ width: 360, height: 640 })
      await page.reload()
      await play()
      await checkLayout(true)
      expect(errors).toEqual([])
    })

  test('a tear projects across atlas islands onto covered mesh skin on ' + backend, async ({ page }) => {
    const { errors, button } = await start(page, backend, 640, 480, '?surface=mesh&figure=lining')
    const intact = await page.evaluate(paperPixels)
    expect(intact.hole[2]!).toBeGreaterThan(intact.hole[1]!)
    await button('Trim').tap()
    await expect(page.locator('.hud .words-chip').filter({ hasText: 'Trim: None' })).toBeVisible()
    const torn = await page.evaluate(paperPixels)
    expect(torn.hole[1]!).toBeGreaterThan(Math.max(torn.hole[0]!, torn.hole[2]!))
    expect(torn.outside).toEqual(intact.outside)
    expect(torn.paint).toEqual(intact.paint)
    await button('Trim').tap()
    await expect.poll(async () => (await page.evaluate(paperPixels)).strip).toEqual(intact.strip)
    expect(errors).toEqual([])
  })

  for (const look of ['vintage', 'modern'])
    test('a warm point light reaches the painted mesh in ' + look + ' on ' + backend, async ({ page }) => {
      const { errors, button } = await start(page, backend, 640, 480, '?surface=mesh&lamp&look=' + look)
      await button('Tint').tap()
      await expect(page.locator('.hud .words-chip').filter({ hasText: 'Tint: On' })).toBeVisible()
      const { strip } = await page.evaluate(paperPixels)
      expect(strip[3]![0]!).toBeGreaterThan(strip[11]![0]!)
      expect(errors).toEqual([])
    })

  test('external dust without _ATLAS_UV tints only the selected region on ' + backend, async ({ page }) => {
    const { errors, button } = await start(page, backend, 640, 480, '?surface=dust')
    const before = await page.evaluate(paperPixels)
    await button('Tint').tap()
    await expect(page.locator('.hud .words-chip').filter({ hasText: 'Tint: On' })).toBeVisible()
    const after = await page.evaluate(paperPixels)
    expect(after.greenLeft).toBeGreaterThan(before.greenLeft)
    expect(after.greenRight).toBe(before.greenRight)
    await button('Tint').tap()
    await expect.poll(async () => (await page.evaluate(paperPixels)).greenLeft).toBe(before.greenLeft)
    expect(errors).toEqual([])
  })
}
