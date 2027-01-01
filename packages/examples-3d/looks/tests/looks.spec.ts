import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import type { uploads } from './textures.ts'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { readRgba } from '@automataframework/3d/bake'
import { start, resume } from '../../camera/start.ts'
import { paceFrames } from '../../camera/pace.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { buildLooks, buildTextureProbe } from '../../../../scripts/preview.ts'
import type { Targets } from '@automataframework/3d'
declare global {
  interface Window {
    uploads: typeof uploads
  }
}
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    inspect: ReturnType<typeof import('../../shared/src/inspection.ts').vintageInspection>
    read(): Promise<Targets>
    yaw(): number
    rendererName3D(): string
  }
}
// SimulationHost creation can outlast the default minute on a software renderer.
test.describe.configure({ timeout: 180000 })
test.use({
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
async function courtyard(page: Page, folder: string, backend: string) {
  await buildLooks(folder)
  await paceFrames(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('http://localhost/looks/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
  )
  if (backend === 'webgl2')
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  const open = async (query: string) => {
    await page.goto('http://localhost/looks/' + (query ? query + '&touch' : '?touch'))
    await start(page)
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
  }
  return { errors, open }
}
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-67, RST-68 explore the Vintage courtyard on ' + backend, async ({ page }, info) => {
    // The computer profile also checks the laptop framing and reads the full-size canvas.
    test.setTimeout(info.project.name === 'computer' ? 720000 : 480000)
    const folder = info.outputPath('looks')
    const { errors, open } = await courtyard(page, folder, backend)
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
        stations: ['day', 'dusk', 'night', 'rain', 'fog'],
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
    await page.getByRole('button', { name: 'Edges', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'CRT', exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Splat', exact: true }).tap()
    await checkEffects(page)
    expect((await sample()).left).not.toBe(day.left)
    expect(errors).toEqual([])
  })
  test('RST-68 the courtyard link restores the sky and effects on ' + backend, async ({ page }, info) => {
    // The linked scene opens with both effects active on its first frame.
    test.setTimeout(420000)
    const { errors, open } = await courtyard(page, info.outputPath('looks'), backend)
    await open('?atmosphere=dusk&edges=1&surface=splat')
    await expect(page.locator('.chip.text').filter({ hasText: 'Sky:' })).toContainText('Dusk')
    await checkEffects(page)
    expect(errors).toEqual([])
  })
}
async function checkEffects(page: Page) {
  const body = page.getByRole('group', { name: 'Body: Edges · Splat', exact: true })
  await expect(body).toBeVisible()
  const [pause, chip] = await Promise.all([
    page.getByRole('button', { name: 'Pause', exact: true }).boundingBox(),
    body.boundingBox(),
    expect(body).toContainText('Edges · Splat'),
  ])
  expect(chip!.x + chip!.width).toBeLessThan(pause!.x)
}

test('the courtyard HUD clears the stick and buttons on a landscape phone', async ({ page }, info) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 844, height: 390 })
  const { open } = await courtyard(page, info.outputPath('looks'), 'webgl2')
  await open('')
  const chips = page.locator('.words-chip')
  await expect(chips).toHaveCount(4)
  await expect(page.locator('.pad.stick')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  expect(
    await chips.evaluateAll((items) => {
      const controls = Array.from(document.querySelectorAll('button, .pad'), (node) => node.getBoundingClientRect())
      return items
        .filter((item) => {
          const box = item.getBoundingClientRect()
          return controls.some(
            (other) =>
              other.width &&
              other.height &&
              box.left < other.right &&
              box.right > other.left &&
              box.top < other.bottom &&
              box.bottom > other.top,
          )
        })
        .map((item) => item.textContent)
    }),
  ).toEqual([])
})
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

async function laptop(page: Page) {
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 })
  const canvas = page.locator('canvas').first()
  const button = page.getByRole('button', { name: 'Edges', exact: true })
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
  const outlined = await measure()
  for (const frame of [initial, outlined]) {
    expect(frame.windowPixels).toBeGreaterThan(2000)
    expect(frame.holes).toBe(0)
    expect(frame.sparks).toBe(0)
  }
  expect(initial.figure).toBeGreaterThan(0.35)
  expect(Math.abs(outlined.figure / initial.figure - 1)).toBeLessThan(0.05)
  const screenshot = (await canvas.screenshot({ style: '.touch,.chip {visibility:hidden!important}' })).toString(
    'base64',
  )
  const result = await page.evaluate(async (png) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
    await img.decode()
    const output = document.createElement('canvas')
    const width = (output.width = img.width),
      height = (output.height = img.height)
    const ctx = output.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, width, height).data
    const colours = new Set<number>()
    const rgb = (i: number) => pixels[4 * i]! * 65536 + pixels[4 * i + 1]! * 256 + pixels[4 * i + 2]!
    let split = 0
    const borders = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()]
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const colour = rgb(y * width + x)
        colours.add(colour)
        if (rgb((y & ~1) * width + (x & ~1)) !== colour) split++
        if (x === 0) borders[0]!.add(colour)
        if (x === width - 1) borders[1]!.add(colour)
        if (y === 0) borders[2]!.add(colour)
        if (y === height - 1) borders[3]!.add(colour)
      }
    // The dusk sky is a vertical gradient. There is no horizontal palette dither.
    const sky = [0, 1, 2, 3].map((y) => rgb(y * width))
    return { width, height, colours: colours.size, split, sky, borders: borders.map((row) => row.size) }
  }, screenshot)
  expect(result.width).toBe(1280)
  expect(result.height).toBeGreaterThan(540)
  expect(result.height).toBeLessThan(620)
  expect([outlined.width, outlined.height]).toEqual([initial.width, 360])
  expect(result.colours).toBeGreaterThan(256)
  expect(result.split).toBeGreaterThan(1000)
  const [left, right, top, bottom] = result.borders
  expect(Math.min(left!, right!, bottom!)).toBeGreaterThan(1)
  expect(top).toBe(1)
  expect(new Set(result.sky).size).toBeGreaterThan(1)
  expect(result.sky[0]).toBeGreaterThan(0)
  await button.tap()
}

for (const backend of ['webgl2', 'webgpu'])
  test('RST-111 both looks bind the same material bytes on ' + backend, async ({ page }) => {
    await limitExtensions(page)
    const root = join(import.meta.dirname, '../public/built/courtyard')
    await page.route('http://localhost/**', (route) => {
      const path = new URL(route.request().url()).pathname
      return path === '/'
        ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
        : route.fulfill({ path: join(root, path) })
    })
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({ type: 'module', content: await buildTextureProbe() })
    await page.waitForFunction(() => !!window.uploads)
    const { pixels } = readRgba(readFileSync(join(root, 'materials/brick.palette.png')))
    const converted = hash(pixels),
      source = hash(new Uint8Array(pixels.length).fill(103)),
      fallback = hash(new Uint8Array(pixels.length).fill(201))
    async function check(look: 'modern' | 'vintage', mode: 'source' | 'palette') {
      const {
        backend: actual,
        drawn,
        hashes,
      } = await page.evaluate(([style, textures]) => window.uploads(style, textures), [look, mode] as const)
      expect(actual).toBe(backend)
      expect(drawn).toBe(true)
      expect(hashes).toContain(fallback)
      expect(hashes).toContain(mode === 'palette' ? converted : source)
      expect(hashes).not.toContain(mode === 'palette' ? source : converted)
    }
    await check('vintage', 'palette')
    await check('modern', 'palette')
    await check('vintage', 'source')
    await check('modern', 'source')
  })

test('one engine switches shading and post in the courtyard', async ({ page }, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 844, height: 390 })
  const { errors, open } = await courtyard(page, info.outputPath('looks'), 'webgl2')
  await open('?station=one-engine&look=modern&lighting=retro&post=film')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByRole('group', { name: 'Splat: Retro' })).toBeVisible({ timeout: 60000 })
  await button('Splat').tap()
  await expect(page.getByRole('group', { name: 'Splat: Physical' })).toBeVisible({ timeout: 60000 })
  await button('Sky').tap()
  await expect(page.getByRole('group', { name: 'Sky: Post' })).toBeVisible({ timeout: 60000 })
  await button('Splat').tap()
  await expect(page.getByRole('group', { name: 'Splat: Screen' })).toBeVisible({ timeout: 60000 })
  await page.screenshot({ path: info.outputPath('one-engine.png') })
  await button('Edges').tap()
  await expect(page.getByRole('group', { name: 'Sky: Edges' })).toBeVisible({ timeout: 60000 })
  await button('Textures').tap()
  await expect(page.getByRole('group', { name: 'Sky: Palette' })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('group', { name: 'Splat: On' })).toBeVisible({ timeout: 60000 })
  expect(errors).toEqual([])
})
