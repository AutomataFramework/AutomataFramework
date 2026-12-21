import { start, resume } from '../../camera/start.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { buildLooks } from '../../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
import { resurrect64 } from '../../../vintage-3d/src/features/palette/palette.ts'
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    inspect: ReturnType<typeof import('@automataframework/vintage-3d').vintageInspection3D>
    read(): Promise<Targets3D>
    yaw(): number
    rendererName3D(): string
  }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-67, RST-68 explore the Vintage courtyard on ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('looks')
    await buildLooks(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/looks/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addInitScript(() => {
      const host = globalThis as Browser
      host.button = -1
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [
          {
            index: 0,
            connected: true,
            mapping: 'standard',
            axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({
              pressed: host.button === i,
              value: Number(host.button === i),
            })),
          },
        ],
      })
    })
    const open = async (query: string) => {
      await page.goto('http://localhost/looks/' + (query ? query + '&touch' : '?touch'))
      await start(page, !query)
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    }
    await open('')
    const buttons = page.locator('.touch .pad')
    async function sample() {
      return page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const { owner, colour } = await (globalThis as Browser)['__automata3D'].read()
        return {
          left: owner.filter((id) => id === 60001).length,
          right: owner.filter((id) => id === 60002).length,
          wall: owner.filter((id) => id > 1 && id < 100).length,
          value: colour.reduce((a, b) => a + b, 0),
        }
      })
    }
    for (const box of await buttons.evaluateAll((nodes) =>
      nodes.map((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]),
    ))
      expect(Math.min(...box)).toBeGreaterThanOrEqual(44)
    const day = await sample()
    expect(Math.min(day.left, day.right, day.wall)).toBeGreaterThan(500)
    await test.step('Inspect the built plan without changing the live courtyard', async () => {
      const inspection = await page.evaluate(async () => {
        const { inspect } = (globalThis as Browser)['__automata3D']
        const draw = (offset: number) => inspect.render({ station: 'day', offset, layers: true })
        const first = await draw(0)
        const shifted = await draw(1)
        const still = await draw(0)
        if (!('layers' in first && 'layers' in shifted)) throw Error('Missing inspection layers.')
        const layers = first.layers
        const differences = layers.ownerIds.reduce(
          (sum, id, i) => sum + Number(i % first.width !== first.width - 1 && shifted.layers.ownerIds[i + 1] !== id),
          0,
        )
        return {
          stations: inspect.stations().map((view) => view.station),
          width: first.width,
          height: first.height,
          differences,
          same: still.pixels.every((value, i) => value === first.pixels[i]),
          figure: layers.ownerIds.filter((id) => id === 60001).length,
          contrast: layers.background.some((value, i) => value !== first.pixels[i]),
          lights: layers.lights,
          triangles: layers.triangles,
          drawCalls: layers.drawCalls,
          bytes: inspect.release(),
        }
      })
      expect(inspection).toMatchObject({
        stations: ['day', 'dusk', 'night', 'rain', 'fog', 'dusk-palette'],
        width: 640,
        height: 360,
        same: true,
        contrast: true,
        lights: 6,
        bytes: 0,
      })
      expect(inspection.figure).toBeGreaterThan(500)
      expect(inspection.differences).toBeLessThan(100)
      expect(inspection.triangles).toBeGreaterThan(inspection.drawCalls)
      expect(inspection.drawCalls).toBeGreaterThan(0)
      expect(await sample()).toEqual(day)
    })
    const values = [day.value]
    for (const name of ['Dusk', 'Night', 'Rain', 'Fog']) {
      // oxlint-disable-next-line no-await-in-loop
      await page.getByRole('button', { name: 'Sky', exact: true }).tap()
      // oxlint-disable-next-line no-await-in-loop
      await expect(page.locator('.chip.text').filter({ hasText: 'Sky:' })).toContainText(name)
      // oxlint-disable-next-line no-await-in-loop
      values.push((await sample()).value)
    }
    expect(new Set(values).size).toBe(5)
    const canvas = page.locator('canvas').first()
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() !== 0)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('KeyC')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() === 0)
    const pad = (button: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, button)
    await page.keyboard.press('KeyA')
    await expect(page.locator('.chip.text').filter({ hasText: 'Sky:' })).toContainText('Day')
    // Both bindings drive the same action. Sample the key release before the next press.
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await pad(0)
    await expect(page.locator('.chip.text').filter({ hasText: 'Sky:' })).toContainText('Dusk')
    await pad(-1)
    await expect(page.locator('.chip.text').filter({ hasText: 'Body:' })).toContainText('Mesh')
    if (info.project.name === 'computer') await laptop(page)
    const yaw = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].yaw())
    const touch = (type: string, clientX: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
    async function drag() {
      await touch('pointerdown', 80)
      await touch('pointermove', 150)
      await touch('pointerup', 150)
      await expect.poll(yaw).not.toBe(0)
    }
    await drag()
    await pad(11)
    await expect.poll(yaw).toBe(0)
    await pad(-1)
    await drag()
    await canvas.evaluate((target) => {
      for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
        target.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 6, clientX: 160, clientY: 200 }),
        )
    })
    await expect.poll(yaw).toBe(0)
    // Headless pages reject native lock. Exercise the canvas listener and the browser change event.
    await canvas.evaluate((target) => {
      function lock(active: boolean) {
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: active ? target : null })
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      target.requestPointerLock = async () => lock(true)
      document.exitPointerLock = () => lock(false)
    })
    await canvas.click()
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
    await resume(page)
    await page.keyboard.press('KeyP')
    await expect(page.locator('.chip.text').filter({ hasText: 'Body:' })).toContainText('Palette')
    await page.getByRole('button', { name: 'Edges', exact: true }).tap()
    await page.getByRole('button', { name: 'CRT', exact: true }).tap()
    await page.getByRole('button', { name: 'Splat', exact: true }).tap()
    await expect(page.locator('.chip.text').filter({ hasText: 'Body:' })).toContainText('Palette · Edges · CRT · Splat')
    expect((await sample()).left).not.toBe(day.left)
    await open('?atmosphere=dusk&palette=resurrect64&edges=1&crt=1&surface=splat')
    await expect(page.locator('.chip.text').filter({ hasText: 'Sky:' })).toContainText('Dusk')
    await expect(page.locator('.chip.text').filter({ hasText: 'Body:' })).toContainText('Palette · Edges · CRT · Splat')
    expect(errors).toEqual([])
  })
}

async function laptop(page: Page) {
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 })
  const canvas = page.locator('canvas').first()
  const button = page.getByRole('button', { name: 'Palette' })
  const measure = () =>
    page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const { width, height, owner, colour } = await (globalThis as Browser)['__automata3D'].read()
      const { owners } = await (await fetch('built/courtyard/world.json')).json()
      const backing = new Set<number>(
        Object.entries<number>(owners)
          .filter(([key]) => /^(left|right|far|lantern)-[0-3]$/.test(key))
          .map(([, id]) => id),
      )
      let holes = 0,
        sparks = 0,
        windowPixels = 0,
        top = height,
        bottom = 0
      owner.forEach((id, i) => {
        const y = Math.floor(i / width)
        if (id === 60001) {
          top = Math.min(y, top)
          bottom = Math.max(y, bottom)
        }
        if (y >= height / 2 && id === 0) holes++
        if (backing.has(id)) {
          windowPixels++
          if (colour[i * 4]! > 150 && [1, -1, width, -width].every((delta) => owner[i + delta] === owners['yard-0']))
            sparks++
        }
      })
      return { width, height, holes, sparks, windowPixels, figure: (bottom - top + 1) / height }
    })
  const initial = await measure()
  await button.tap()
  const palette = await measure()
  for (const frame of [initial, palette]) {
    expect(frame.windowPixels).toBeGreaterThan(2000)
    expect(frame.holes).toBe(0)
    expect(frame.sparks).toBe(0)
  }
  expect(initial.figure).toBeGreaterThan(0.35)
  expect(Math.abs(palette.figure / initial.figure - 1)).toBeLessThan(0.05)
  const screenshot = (await canvas.screenshot({ style: '.touch,.chip {visibility:hidden!important}' })).toString(
    'base64',
  )
  const result = await page.evaluate(
    async ({ png, colours }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + png
      await img.decode()
      const output = document.createElement('canvas')
      const width = (output.width = img.width),
        height = (output.height = img.height)
      const ctx = output.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const pixels = ctx.getImageData(0, 0, width, height).data
      const allowed = new Set(colours.map((c) => parseInt(c.slice(1), 16)))
      const rgb = (i: number) => pixels[4 * i]! * 65536 + pixels[4 * i + 1]! * 256 + pixels[4 * i + 2]!
      let invalid = 0,
        split = 0
      const borders = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()]
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const colour = rgb(y * width + x)
          if (!allowed.has(colour)) invalid++
          if (rgb((y & ~1) * width + (x & ~1)) !== colour) split++
          if (x === 0) borders[0]!.add(colour)
          if (x === width - 1) borders[1]!.add(colour)
          if (y === 0) borders[2]!.add(colour)
          if (y === height - 1) borders[3]!.add(colour)
        }
      return { width, height, invalid, split, borders: borders.map((row) => row.size) }
    },
    { png: screenshot, colours: resurrect64 },
  )
  expect(result.width).toBe(1280)
  expect(result.height).toBeGreaterThan(540)
  expect(result.height).toBeLessThan(620)
  expect([palette.width, palette.height]).toEqual([640, Math.ceil(result.height / 2)])
  expect(result.invalid).toBe(0)
  expect(result.split).toBe(0)
  expect(Math.min(...result.borders)).toBeGreaterThan(1)
  await button.tap()
}
