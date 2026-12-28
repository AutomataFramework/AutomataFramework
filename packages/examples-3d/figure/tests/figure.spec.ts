import { chromium3DLaunchOptions, limitExtensions, threeExtensions } from '../../../../scripts/chromium-3d.ts'
import { rearPoses, markLayers } from './rear.ts'
import { automataBase } from '@automataframework/base-figures'
import { test, expect, type Page } from '@playwright/test'
import { bakeModel, packGlb } from '@automataframework/3d/bake'
import type { VintageControls } from '@automataframework/3d/vintage'
import type { clothDraw } from '@automataframework/characters/draw'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildFigure } from '../../../../scripts/preview.ts'
import type { inspection, Stage3D } from '@automataframework/3d'

type Studio = {
  redraw(): void
  select(surface: 0 | 1): void
  vintage: VintageControls
  motion: ReturnType<typeof clothDraw>
  pose3D: typeof import('@automataframework/3d/scene').pose
  stage: Stage3D & Pick<Awaited<ReturnType<import('@automataframework/core').OpenStage>>, 'draw'>
  yaw(): number
  inspect: ReturnType<ReturnType<typeof inspection>['connect']>
  modern: import('@automataframework/3d/modern').ModernControls
}
type Browser = typeof globalThis & {
  __automata: {
    state(): { tick: number; game: Record<string, string> }
    feed(inputs: { down: string[]; sticks: Record<string, never> }[]): void
  }
  __automata3D: Studio
  advance: () => void
  askedExtensions: Set<string>
  button: number
}

test.use({
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
const legacy = new Map<string, Buffer>()
test.beforeAll(async () => {
  test.setTimeout(150000)
  folder = mkdtempSync(join(tmpdir(), 'figure-'))
  await buildFigure(folder)
  const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
  for (const { asset, content } of automataBase) {
    expect(manifest.assets).toContainEqual(asset)
    expect(manifest.content).toContainEqual(content)
  }
  for (const id of ['keeper', 'watchman']) {
    const path = join(folder, 'built', id)
    const bytes = readFileSync(path + '.glb')
    const { rig, bake } = JSON.parse(readFileSync(path + '-splat.json', 'utf8'))
    const end = 20 + bytes.readUInt32LE(12)
    const model = JSON.parse(bytes.toString('utf8', 20, end))
    delete model.extras
    for (const { attributes } of model.meshes[0].primitives) {
      delete attributes['_CLOTH_WEIGHTS']
      delete attributes['_CLOTH_PARTICLES']
    }
    const result = bakeModel(id, packGlb(model, bytes.subarray(end + 8)), { names: rig, ...bake })
    if (!result.ok) throw Error(result.problems[0]!.message)
    legacy.set('/figure/built/' + id + '.splat.glb', Buffer.from(result.value))
  }
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})
test.beforeEach(async ({ page }) => {
  await page.route('http://localhost/figure/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
  )
})
const control = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
async function start(page: Page, query = '', settings = false) {
  await page.goto('http://localhost/figure/' + query, { timeout: 120000 })
  const enter = (name: string | RegExp) => control(page, name).tap()
  await enter(/^(Tap|Click) to try$/)
  if (settings) {
    await control(page, 'Settings').tap()
    await control(page, /Back/).tap()
  }
  await enter('Start')
  await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().tick > 0)
}
async function checkPlacement(page: Page) {
  const overlap = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    const { stage } = (globalThis as Browser)['__automata3D']
    const { owner, width, height } = await stage.readTargets3D()
    const canvas = stage.canvas.getBoundingClientRect()
    const boxes = Array.from(document.querySelectorAll('button, .words-chip'), (button) =>
      button.getBoundingClientRect(),
    )
    const seen = new Set<number>()
    for (const [index, id] of owner.entries()) {
      if (id !== 2 && id !== 3) continue
      seen.add(id)
      const x = canvas.left + (((index % width) + 0.5) * canvas.width) / width
      const y = canvas.top + ((Math.floor(index / width) + 0.5) * canvas.height) / height
      if (boxes.some((box) => box.left <= x && x < box.right && box.top <= y && y < box.bottom)) return { x, y, id }
    }
    return [...seen].toSorted()
  })
  expect(overlap).toEqual([2, 3])
}
function checkExtensions(names: string[], backend: string) {
  expect(names.filter((name) => !(threeExtensions as readonly string[]).includes(name))).toEqual([])
  if (backend === 'webgl2') expect(names.length).toBeGreaterThan(0)
}
for (const backend of ['webgl2', 'webgpu'])
  test('RST-68 figure controls and inspection on ' + backend, async ({ page }) => {
    test.setTimeout(240000)
    await limitExtensions(page)
    await page.addInitScript((renderer) => {
      const host = globalThis as Browser
      if (renderer === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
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
    page.setDefaultTimeout(60000)
    const chip = (name: string) =>
      expect(page.getByRole('group', { name, exact: true })).toBeVisible({ timeout: 30000 })
    async function open(query: string, name: string) {
      await start(page, query, !query)
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
      await chip('Surface: ' + name)
    }
    await open('?look=vintage&surface=mesh', 'Mesh')
    const vintageGrid = await page.evaluate(async () => {
      const { width, height } = await (globalThis as Browser)['__automata3D'].stage.readTargets3D()
      return Math.min(width, height)
    })
    expect(vintageGrid).toBe(360)
    await open('?surface=splat', 'Splats')
    await open('?surface=compare', 'Compare')
    await chip('View: Mesh | Splat')
    await open('', 'Splats')
    await chip('Pair: Dressed')
    await checkPlacement(page)
    await open('?pair=bare&surface=mesh', 'Mesh')
    await chip('View: Front')
    await chip('Pair: Bare')
    await checkPlacement(page)
    for (const box of await page
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()))) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
    }
    const view = page.getByRole('group', { name: 'View: Front' })
    const before = await view.boundingBox()
    await control(page, 'Pair').tap()
    await chip('Pair: Dressed')
    expect(await view.boundingBox()).toEqual(before)
    await checkPlacement(page)
    expect(await page.evaluate(() => (globalThis as Browser)['__automata'].state().game)).toEqual({
      pair: 'pairAuthored',
      surface: 'surfaceMesh',
      view: 'viewFront',
    })
    await page.keyboard.press('KeyB')
    await chip('Pair: Bare')
    const keyboard = page.getByRole('group', { name: 'Keyboard and mouse' }).locator('.line')
    await expect(keyboard).toHaveClass(/paged/, { timeout: 30000 })
    await Promise.all(
      ['Surface', 'View', 'Pair'].map((label) =>
        expect(keyboard.locator('.hint').filter({ hasText: label })).toBeVisible(),
      ),
    )
    const clipped = await keyboard.evaluate((line) => {
      const box = line.getBoundingClientRect()
      return Array.from(line.children)
        .filter((hint) => {
          const rect = hint.getBoundingClientRect()
          return getComputedStyle(hint).visibility === 'visible' && (rect.left < box.left || rect.right > box.right)
        })
        .map((hint) => hint.textContent)
    })
    expect(clipped).toEqual([])
    const canvas = page.locator('canvas').first()
    await canvas.tap()
    await control(page, 'Surface').tap()
    await chip('Surface: Splats')
    // The key and touch button share one action. Read the release before pressing it again.
    const pressed = await page.evaluate(() => (globalThis as Browser)['__automata'].state().tick)
    await page.waitForFunction((tick) => (globalThis as Browser)['__automata'].state().tick > tick, pressed)
    await page.keyboard.press('KeyV')
    await chip('Surface: Compare')
    await chip('View: Mesh | Splat')
    await page.keyboard.press('Space')
    await chip('View: Front')
    await canvas.tap()
    await control(page, 'View').tap()
    await chip('View: Three-quarter')
    const pad = (index: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, index)
    await pad(2)
    await chip('Pair: Dressed')
    await pad(3)
    await chip('View: Face & hands')
    await pad(0)
    await chip('Surface: Splats')
    await pad(-1)
    const original = page.viewportSize()!
    await page.setViewportSize({ width: 360, height: 640 })
    await page.keyboard.press('KeyR')
    await chip('View: Mesh | Splat')
    const compare = await page.getByRole('group', { name: 'View: Mesh | Splat' }).boundingBox()
    expect(compare!.x + compare!.width).toBeLessThanOrEqual(page.viewportSize()!.width - 10)
    await page.setViewportSize({ width: 640, height: 360 })
    await canvas.tap()
    await expect(control(page, 'Style')).toBeVisible()
    await chip('Pair: Dressed')
    await chip('Surface: Compare')
    await expect
      .poll(() =>
        page.evaluate(() => {
          const surface = document.querySelector('[aria-label="Surface: Compare"]')!.getBoundingClientRect()
          const style = document.querySelector('button[aria-label="Style"]')!.getBoundingClientRect()
          return Math.hypot(Math.max(0, style.left - surface.right), Math.max(0, style.top - surface.bottom))
        }),
      )
      .toBeGreaterThanOrEqual(6)
    await page.setViewportSize(original)
    await page.keyboard.press('KeyV')
    await chip('Surface: Mesh')
    await chip('View: Front')
    const centered = () => page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() === 0)
    const touch = (type: string, clientX: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
    async function drag() {
      await touch('pointerdown', 80)
      await touch('pointermove', 150)
      await touch('pointerup', 150)
      await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() !== 0)
    }
    await drag()
    await page.keyboard.press('KeyC')
    await centered()
    await drag()
    await pad(11)
    await centered()
    await pad(-1)
    await drag()
    await canvas.evaluate((target) => {
      for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
        target.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 6, clientX: 160, clientY: 200 }),
        )
    })
    await centered()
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
    if (await control(page, 'Pause').isVisible()) await control(page, 'Pause').click()
    await control(page, 'Resume').waitFor()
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
        extensions: [...host.askedExtensions],
      }
    })
    for (const image of frame.authored) expect(image.owners).toContain(2)
    expect(frame.authored[0]!.triangles).toBeGreaterThan(frame.mesh.triangles)
    expect(frame.close.owners).toContain(2)
    expect(frame.close.owners).not.toContain(3)
    checkExtensions(frame.extensions, backend)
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
  test(`RST-43 and RST-88 cloth coverage and release in Vintage and Modern on ${backend}`, async ({ page }) => {
    test.setTimeout(240000)
    await limitExtensions(page)
    await page.addInitScript((renderer) => {
      // Auto counts slow readbacks as slow play while the test controls the shell clock.
      localStorage.setItem('automata:figure:settings', JSON.stringify({ graphics: 'medium' }))
      if (renderer === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
    }, backend)
    async function prepare() {
      await start(page, '?pair=bare&surface=mesh')
      // Queue the shell's next frame after layout settles, then tick at 60 Hz.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const host = globalThis as Browser
            const frames = new Map<number, FrameRequestCallback>()
            let next = 0
            const schedule = requestAnimationFrame
            const queue = (callback: FrameRequestCallback) => {
              frames.set(++next, callback)
              return next
            }
            window.requestAnimationFrame = queue
            window.cancelAnimationFrame = (id) => {
              frames.delete(id)
            }
            schedule((time) => {
              // Three polls WebGL2 readback fences on native frames between shell ticks.
              window.requestAnimationFrame = schedule
              // Keep the pre-shell cloth reference canvas. Its header and footer took 154 px, plus a 56 px phone row.
              const { stage } = host['__automata3D']
              stage.fit(innerWidth, innerHeight - (innerWidth <= 580 ? 210 : 154))
              const draw = stage.draw
              stage.draw = (game, state) => {
                // Changing a localized chip can move the HUD between two captures.
                stage.setUncoveredArea()
                draw(game, state)
              }
              // Start just past a tick boundary so floating-point rounding cannot lose the first press.
              let frame = 0
              host.advance = () => {
                const now = time + 1 + (++frame * 1000) / 60
                const current = [...frames.values()]
                frames.clear()
                window.requestAnimationFrame = queue
                try {
                  for (const callback of current) callback(now)
                } finally {
                  window.requestAnimationFrame = schedule
                }
              }
              resolve()
            })
          }),
      )
    }
    await prepare()
    const result = await page.evaluate(async () => {
      const host = globalThis as Browser
      const { stage, motion, vintage, modern, redraw, select } = host['__automata3D']
      async function frame(...down: string[]) {
        host['__automata'].feed([{ down, sticks: {} }])
        host.advance()
        return stage.readTargets3D()
      }
      const mesh = await frame('pair')
      if (host['__automata'].state().game.pair !== 'pairAuthored') throw Error('Missing authored pair')
      const next = await frame()
      const splat = await frame('surface')
      if (host['__automata'].state().game.surface !== 'surfaceSplat') throw Error('Missing authored splats')
      // Compare the two rest frames, then advance a tick for wind.
      select(0)
      redraw()
      const settled = await stage.readTargets3D()
      select(1)
      redraw()
      const fresh = await stage.readTargets3D()
      const later = await frame()
      const same = (a: typeof mesh, b: typeof mesh) =>
        a.colour.every((pixel, i) => pixel === b.colour[i]) && a.owner.every((id, i) => id === b.owner[i])
      if (!same(splat, fresh)) throw Error('Reset splats must match a fresh draw')
      async function compare(surface: 0 | 1) {
        select(surface)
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
      const modes = [await compare(0), await compare(1)]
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
      stage.quality(1)
      stage.look('modern')
      async function displaced(surface: 0 | 1) {
        select(surface)
        await modern.update({ cloth: () => undefined })
        const off = await frame()
        let shift = 0
        await modern.update({
          cloth(batch) {
            const source = motion.cloth(batch)
            if (source) for (let i = 0; i < source.offsets.length; i += 4) source.offsets.set([shift, 0, 0, 0], i)
            return source
          },
        })
        const zero = await frame()
        shift = 0.14
        const moved = await frame()
        return { parity: same(off, zero), movement: !same(zero, moved), zero }
      }
      const solid = await displaced(0),
        dots = await displaced(1)
      const modernMasks = coverage(solid.zero, dots.zero)
      const cloth = [solid, dots].map(({ parity: samePixels, movement }) => ({ parity: samePixels, movement }))
      const name = stage.rendererName3D()
      const live = stage.gpuBytes3D()
      stage.release()
      return {
        name,
        masks,
        cloth,
        modernMasks,
        parity,
        plain,
        live,
        released: stage.gpuBytes3D(),
        extensions: [...host.askedExtensions],
        movement: [
          mesh.colour.some((v, i) => v !== next.colour[i]),
          splat.colour.some((v, i) => v !== later.colour[i]),
        ],
      }
    })
    expect(result.name).toBe(backend)
    checkExtensions(result.extensions, backend)
    expect(result.live).toBeGreaterThan(0)
    expect(result.released).toBe(0)
    expect(result.cloth).toEqual(Array.from({ length: 2 }, () => ({ parity: true, movement: true })))
    for (const mask of result.modernMasks)
      expect.soft(mask.missed, JSON.stringify(result.modernMasks)).toBeLessThanOrEqual(0.02)
    expect(result.movement).toEqual([true, true])
    expect(result.parity).toEqual([true, true])
    expect(result.plain).toEqual([true, true])
    for (const mask of result.masks) {
      expect.soft(mask.interior).toBeGreaterThan(1000)
      expect.soft(mask.missed, JSON.stringify(result)).toBeLessThanOrEqual(0.02)
      expect.soft(mask.mismatch, JSON.stringify(result)).toBeLessThanOrEqual(0.15)
      expect.soft(mask.holes, JSON.stringify(result)).toBeLessThanOrEqual(0.001)
      expect.soft(mask.difference).toBeGreaterThanOrEqual(10)
      expect.soft(mask.difference).toBeLessThanOrEqual(30)
    }
    const loaded = new Set<string>()
    await page.route('**/*.splat.glb', (route) => {
      const body = legacy.get(new URL(route.request().url()).pathname)
      if (body) loaded.add(route.request().url())
      return body ? route.fulfill({ body }) : route.fallback()
    })
    await prepare()
    const old = await page.evaluate(async () => {
      const host = globalThis as Browser
      const { stage } = host['__automata3D']
      host['__automata'].feed([{ down: ['pair', 'surface'], sticks: {} }])
      host.advance()
      const first = await stage.readTargets3D()
      host.advance()
      const second = await stage.readTargets3D()
      stage.release()
      return {
        owners: [...new Set(first.owner)],
        still: first.colour.every((v, i) => v === second.colour[i]),
        bytes: stage.gpuBytes3D(),
        extensions: [...host.askedExtensions],
      }
    })
    expect(loaded.size).toBe(2)
    expect(old.owners).toEqual(expect.arrayContaining([2, 3]))
    expect(old.still).toBe(true)
    expect(old.bytes).toBe(0)
    checkExtensions(old.extensions, backend)
  })
}

test('RST-43 both coats hide inner splats in rear and three-quarter jumps', async ({ page }) => {
  test.setTimeout(300000)
  await page.route('**/built/*.glb', (route) =>
    route.fulfill({
      body: markLayers(join(folder, new URL(route.request().url()).pathname.slice(8))),
      contentType: 'model/gltf-binary',
    }),
  )
  await start(page, '?surface=mesh')
  const result = await page.evaluate(
    async (poses) => {
      const { stage, redraw, select, inspect, modern, pose3D: pose } = (globalThis as Browser)['__automata3D']
      inspect.stations('watchman')
      stage.fit(1200, 884)
      stage.look('modern')
      await modern.update({ cloth: () => undefined })
      const draw = stage.draw
      let angle = 0
      stage.draw = (game, state) => {
        // Install the test pose before the read-only prepare phase, then restore the live actors.
        const actors = Array.from(state.world.query(pose), (entity) => entity.get(pose)!)
        const originals = actors.map((actor) => actor.matrices)
        try {
          for (const actor of actors) {
            const x = actor.root[12]!
            actor.matrices = poses[x < 0 ? 0 : 1]![angle]!.map((value, i) => (i % 16 === 12 ? value + x : value))
          }
          draw(game, state)
        } finally {
          for (const [index, actor] of actors.entries()) actor.matrices = originals[index]!
        }
      }
      async function measure(index: number) {
        angle = index
        select(0)
        redraw()
        const { width, height, colour } = await stage.readTargets3D()
        const coat = Uint8Array.from({ length: width * height }, (_, i) =>
          Number(colour[4 * i + 2]! > 1.5 * colour[4 * i]! && colour[4 * i + 2]! < 160),
        )
        const strap = Uint8Array.from({ length: coat.length }, (_, i) =>
          Number(colour[4 * i + 1]! > 100 && colour[4 * i]! < 50 && colour[4 * i + 2]! < 50),
        )
        const skin = Uint8Array.from({ length: coat.length }, (_, i) =>
          Number(i % width >= width / 2 && colour[4 * i]! > 100 && colour[4 * i + 1]! < 50 && colour[4 * i + 2]! < 50),
        )
        select(1)
        redraw()
        const marked = (await stage.readTargets3D()).colour
        // Exclude the five-pixel silhouette fringe where ellipses and triangles have different edges.
        const counts = [0, 0],
          leaks = [0, 0],
          hair = [0, 0],
          markers = [0, 0]
        let strapArea = 0,
          aligned = 0,
          visible = 0,
          exposed = 0,
          missing = 0
        const green = (i: number) => marked[4 * i + 1]! > 100 && marked[4 * i]! < 50 && marked[4 * i + 2]! < 50
        const near = [-width - 1, -width, 1 - width, -1, 0, 1, width - 1, width, width + 1]
        function inside(mask: Uint8Array, i: number) {
          for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (!mask[i + y * width + x]) return false
          return true
        }
        for (let i = 0; i < coat.length; i++) {
          if (green(i)) visible++
          if (strap[i]) {
            strapArea++
            // On a grazing shoulder the entire strap can be one pixel wide.
            if (near.some((offset) => green(i + offset))) aligned++
          }
          if (skin[i] && inside(skin, i)) {
            exposed++
            if (marked[4 * i]! < 120 || marked[4 * i + 1]! > 50 || marked[4 * i + 2]! < 120) missing++
          }
          const side = Number(i % width >= width / 2)
          if (coat[i]) counts[side]!++
          if (marked[4 * i]! > 120 && marked[4 * i + 1]! > 120 && marked[4 * i + 2]! < 50) hair[side]!++
          if (marked[4 * i]! < 120 || marked[4 * i + 1]! > 50 || marked[4 * i + 2]! < 120) continue
          markers[side]!++
          if (coat[i] && inside(coat, i)) leaks[side]!++
        }
        return { counts, leaks, markers, hair, index, strapArea, aligned, visible, exposed, missing }
      }
      // Each read must finish before the next pose replaces the shared target.
      const results: Awaited<ReturnType<typeof measure>>[] = []
      async function next(index: number): Promise<void> {
        if (index === poses[0]!.length) return
        results.push(await measure(index))
        await next(index + 1)
      }
      await next(0)
      return results
    },
    ['watchman', 'keeper'].map((id) => rearPoses(folder, id)),
  )
  for (const { counts, leaks, markers, hair, index, strapArea, aligned, visible, exposed, missing } of result) {
    if (index < 12) {
      expect(strapArea).toBeGreaterThan(500)
      expect(aligned / strapArea, 'strap alignment ' + index).toBeGreaterThanOrEqual(0.85)
      expect(visible / strapArea, 'visible strap ' + index).toBeGreaterThanOrEqual(0.85)
    }
    if ([0, 2, 6].includes(Math.floor(index / 3))) {
      expect(exposed).toBeGreaterThan(500)
      expect(missing / exposed, 'exposed skin hidden ' + index).toBeLessThan(0.05)
    }
    expect(Math.min(...hair)).toBeGreaterThan(0)
    expect(Math.min(...markers)).toBeGreaterThan(1000)
    expect(Math.min(...counts)).toBeGreaterThan(5000)
    expect(leaks, 'rear pose ' + index).toEqual([0, 0])
  }
})
