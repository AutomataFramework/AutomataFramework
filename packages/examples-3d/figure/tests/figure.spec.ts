import { test, expect } from '@playwright/test'
import { bakeModel3D, packGlb3D } from '@automataframework/3d/bake'
import type { vintageLook3D } from '@automataframework/vintage-3d'
import type { clothDraw3D } from '@automataframework/characters-3d/draw'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildFigure } from '../../../../scripts/preview.ts'
import type { inspection3D, Stage3D } from '@automataframework/3d'

type Studio = {
  redraw(): void
  vintage: ReturnType<typeof vintageLook3D>
  motion: ReturnType<typeof clothDraw3D>
  stage: Stage3D
  yaw(): number
  inspect: ReturnType<ReturnType<typeof inspection3D>['connect']>
  rendererName3D(): string
}
type Browser = typeof globalThis & { __automata3D: Studio; advance: () => void; extensions: string[]; button: number }

test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
let folder: string
const legacy = new Map<string, Buffer>()
test.beforeAll(async () => {
  test.setTimeout(150000)
  folder = mkdtempSync(join(tmpdir(), 'figure-'))
  await buildFigure(folder)
  for (const id of ['keeper', 'watchman']) {
    const path = join(folder, 'built', id)
    const bytes = readFileSync(path + '.glb')
    const { rig, bake } = JSON.parse(readFileSync(path + '-splat.json', 'utf8'))
    const end = 20 + bytes.readUInt32LE(12)
    const model = JSON.parse(bytes.toString('utf8', 20, end))
    delete model.extras
    const attributes = model.meshes[0].primitives[0].attributes
    delete attributes['_CLOTH_WEIGHTS']
    delete attributes['_CLOTH_PARTICLES']
    const result = bakeModel3D(id, packGlb3D(model, bytes.subarray(end + 8)), { names: rig, ...bake })
    if (!result.ok) throw Error(result.problems[0]!.message)
    legacy.set('/built/' + id + '.splat.glb', Buffer.from(result.value))
  }
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})
test.beforeEach(async ({ page }) => {
  await page.route('http://localhost/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(1) || 'index.html') }),
  )
})
for (const backend of ['webgl2', 'webgpu'])
  test('RST-68 figure controls and inspection on ' + backend, async ({ page }) => {
    test.setTimeout(240000)
    await page.addInitScript((renderer) => {
      const host = globalThis as Browser
      if (renderer === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
      host.extensions = []
      const prototype = WebGL2RenderingContext.prototype
      prototype.getExtension = new Proxy(prototype.getExtension, {
        apply(target, receiver, args) {
          host.extensions.push(args[0])
          return Reflect.apply(target, receiver, args)
        },
      })
      const schedule = window.requestAnimationFrame
      // Drive live frames explicitly so software rendering cannot starve input events.
      window.requestAnimationFrame = (callback) => {
        if (callback.name !== 'live') return schedule(callback)
        host.advance = () => callback(performance.now())
        return 0
      }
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
    }, backend)
    const advance = () => page.evaluate(() => (globalThis as Browser).advance())
    const header = page.locator('header')
    const surface = (name: string) => page.getByRole('button', { name, exact: true })
    async function open(query: string, name: string) {
      await page.goto('http://localhost/' + query)
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
      await advance()
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
      await expect(surface(name)).toHaveAttribute('aria-pressed', 'true')
    }
    await open('?surface=splat', 'Splat')
    await open('?surface=compare', 'Compare')
    await expect(header).toContainText('Mesh')
    await open('', 'Mesh')
    for (const box of await page
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()))) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
    }
    await surface('Authored').tap()
    await expect(surface('Authored')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('KeyB')
    await advance()
    await expect(surface('Bare')).toHaveAttribute('aria-pressed', 'true')
    await surface('Splat').tap()
    await expect(surface('Splat')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('KeyV')
    await advance()
    await expect(surface('Compare')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Space')
    await advance()
    await expect(header).toHaveText('Front')
    await page.getByText('View ↻').tap()
    await expect(header).toHaveText('Three-quarter')
    const pad = (button: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
        ;(globalThis as Browser).advance()
      }, button)
    await pad(2)
    await expect(surface('Authored')).toHaveAttribute('aria-pressed', 'true')
    await pad(3)
    await expect(header).toHaveText('Face & hands')
    await pad(0)
    await expect(surface('Splat')).toHaveAttribute('aria-pressed', 'true')
    await pad(-1)
    const canvas = page.locator('canvas')
    const yaw = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].yaw())
    const touch = (type: string, clientX: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
    async function drag() {
      await touch('pointerdown', 80)
      await touch('pointermove', 150)
      await touch('pointerup', 150)
      await advance()
      await expect.poll(yaw).not.toBe(0)
    }
    await drag()
    await page.keyboard.press('KeyC')
    await advance()
    await expect.poll(yaw).toBe(0)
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
    await advance()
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
    await canvas.click({ timeout: 60000 })
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
    const frame = await page.evaluate(async () => {
      const host = globalThis as Browser
      const { inspect } = host['__automata3D']
      const views = inspect.stations()
      const render = async (index: number, offset: number) => {
        const image = await inspect.render({ ...views[index]!, offset, layers: true })
        if (!('layers' in image) || !image.layers) throw Error('Missing layers')
        const { ownerIds, depth, background, triangles, drawCalls } = image.layers
        return {
          pixels: image.pixels.length,
          owners: [...new Set(ownerIds)],
          first: ownerIds.indexOf(2),
          depth: depth.length,
          background: background.length,
          triangles,
          drawCalls,
        }
      }
      return {
        views,
        mesh: await render(0, 0),
        shift: await render(0, 9),
        splat: await render(1, 0),
        close: await render(4, 0),
        compare: await render(6, 0),
        authored: await (async () => {
          inspect.stations('keeper')
          const mesh = await render(0, 0)
          const close = await render(4, 0)
          inspect.stations('watchman')
          return [mesh, close, await render(1, 0)]
        })(),
        extensions: host.extensions,
      }
    })
    for (const image of frame.authored) expect(image.owners).toContain(2)
    expect(frame.authored[0]!.triangles).toBeGreaterThan(frame.mesh.triangles)
    expect(frame.close.owners).toContain(2)
    expect(frame.close.owners).not.toContain(3)
    expect(frame.extensions).toEqual([])
    expect(frame.views).toEqual(
      ['duo-front', 'duo-angle', 'face-hands', 'compare'].flatMap((station) =>
        ['mesh', 'splat'].map((look) => ({ station, look })),
      ),
    )
    expect(frame.shift.first).toBe(frame.mesh.first + 9)
    for (const image of [frame.mesh, frame.splat, frame.compare]) {
      expect(image.owners.toSorted()).toEqual([0, 1, 2, 3])
      expect(image.pixels).toBe(512 * 288 * 4)
      expect(image.background).toBe(image.pixels)
      expect(image.depth).toBe(512 * 288)
      expect(image.drawCalls).toBeGreaterThan(2)
    }
    expect(frame.compare.triangles).toBeGreaterThan(frame.mesh.triangles)
    expect(frame.compare.triangles).toBeLessThan(frame.splat.triangles)
  })

for (const backend of ['webgl2', 'webgpu']) {
  test('RST-43 and RST-88 Vintage cloth coverage and release on ' + backend, async ({ page }) => {
    test.setTimeout(240000)
    await page.addInitScript((renderer) => {
      if (renderer === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
      const host = globalThis as Browser
      host.extensions = []
      const original = WebGL2RenderingContext.prototype.getExtension
      WebGL2RenderingContext.prototype.getExtension = new Proxy(original, {
        apply(target, receiver, args) {
          host.extensions.push(args[0])
          return Reflect.apply(target, receiver, args)
        },
      })
      const frames = new Map<number, FrameRequestCallback>()
      let next = 0
      window.requestAnimationFrame = (callback) => {
        frames.set(++next, callback)
        return next
      }
      window.cancelAnimationFrame = (id) => {
        frames.delete(id)
      }
      host.advance = () => {
        const current = [...frames.values()]
        frames.clear()
        for (const callback of current) callback(performance.now())
      }
    }, backend)
    await page.goto('http://localhost/')
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'], undefined, { polling: 100 })
    const result = await page.evaluate(async () => {
      const host = globalThis as Browser
      const { stage, motion, vintage, redraw } = host['__automata3D']
      const buttons = [...document.querySelectorAll('button')]
      const click = (label: string) => buttons.find((button) => button.textContent === label)!.click()
      async function frame() {
        host.advance()
        return stage.readTargets3D()
      }
      click('Authored')
      const mesh = await frame()
      const next = await frame()
      click('Splat')
      const splat = await frame()
      // Compare two freshly settled lattices at the same wind tick.
      click('Mesh')
      redraw()
      const settled = await stage.readTargets3D()
      click('Splat')
      const later = await frame()
      const same = (a: typeof mesh, b: typeof mesh) =>
        a.colour.every((pixel, i) => pixel === b.colour[i]) && a.owner.every((id, i) => id === b.owner[i])
      async function compare(mode: string) {
        click(mode)
        stage.look('plain')
        const fixed = same(await frame(), await frame())
        stage.look('vintage')
        vintage.update({ cloth: () => undefined })
        const off = await frame()
        vintage.update({
          cloth(batch) {
            const source = motion.cloth(batch)
            if (source) source.offsets.fill(0)
            return source
          },
        })
        const zero = await frame()
        return { parity: same(off, zero), fixed, zero }
      }
      const modes = [await compare('Mesh'), await compare('Splat')]
      const parity = modes.map((mode) => mode.parity)
      const plain = modes.map((mode) => mode.fixed)
      const still = modes.map((mode) => mode.zero)
      function coverage(left: typeof mesh, right: typeof mesh) {
        const { width, owner } = left
        return [2, 3].map((id) => {
          let meshCount = 0,
            missed = 0,
            union = 0,
            errors = 0,
            interior = 0,
            holes = 0,
            difference = 0
          for (let i = 0; i < owner.length; i++) {
            const a = owner[i] === id,
              b = right.owner[i] === id
            if (a) meshCount++
            if (a && !b) missed++
            if (a || b) union++
            if (a !== b) errors++

            if (a && owner[i - 1] === id && owner[i + 1] === id && owner[i - width] === id && owner[i + width] === id) {
              interior++
              for (let j = i * 4; j < i * 4 + 3; j++) difference += Math.abs(left.colour[j]! - right.colour[j]!)
              if (!b) holes++
            }
          }
          return {
            interior,
            missed: missed / meshCount,
            mismatch: errors / union,
            holes: holes / interior,
            difference: difference / interior,
          }
        })
      }
      const masks = [...coverage(settled, splat), ...coverage(still[0]!, still[1]!)]
      const name = stage.rendererName3D()
      const live = stage.gpuBytes3D()
      stage.release()
      return {
        name,
        masks,
        parity,
        plain,
        live,
        released: stage.gpuBytes3D(),
        extensions: host.extensions,
        movement: [
          mesh.colour.some((v, i) => v !== next.colour[i]),
          splat.colour.some((v, i) => v !== later.colour[i]),
        ],
      }
    })
    expect(result.name).toBe(backend)
    expect(result.extensions).toEqual([])
    expect(result.live).toBeGreaterThan(0)
    expect(result.released).toBe(0)
    expect(result.movement).toEqual([true, true])
    expect(result.parity).toEqual([true, true])
    expect(result.plain).toEqual([true, true])
    for (const mask of result.masks) {
      expect.soft(mask.interior).toBeGreaterThan(1000)
      expect.soft(mask.missed, JSON.stringify(result)).toBeLessThanOrEqual(0.02)
      expect.soft(mask.mismatch, JSON.stringify(result)).toBeLessThanOrEqual(0.15)
      expect.soft(mask.holes, JSON.stringify(result)).toBeLessThanOrEqual(0.001)
      expect.soft(mask.difference).toBeGreaterThanOrEqual(25)
    }
    const loaded = new Set<string>()
    await page.route('**/*.splat.glb', (route) => {
      const body = legacy.get(new URL(route.request().url()).pathname)
      if (body) loaded.add(route.request().url())
      return body ? route.fulfill({ body }) : route.fallback()
    })
    await page.reload()
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'], undefined, { polling: 100 })
    const old = await page.evaluate(async () => {
      const host = globalThis as Browser
      const { stage } = host['__automata3D']
      for (const label of ['Authored', 'Splat'])
        [...document.querySelectorAll('button')].find((button) => button.textContent === label)!.click()
      host.advance()
      const first = await stage.readTargets3D()
      host.advance()
      const second = await stage.readTargets3D()
      stage.release()
      return {
        owners: [...new Set(first.owner)],
        still: first.colour.every((v, i) => v === second.colour[i]),
        bytes: stage.gpuBytes3D(),
        extensions: host.extensions,
      }
    })
    expect(loaded.size).toBe(2)
    expect(old.owners).toEqual(expect.arrayContaining([2, 3]))
    expect(old.still).toBe(true)
    expect(old.bytes).toBe(0)
    expect(old.extensions).toEqual([])
  })
}
