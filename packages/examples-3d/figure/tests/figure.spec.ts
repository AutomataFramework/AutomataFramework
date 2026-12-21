import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildFigure } from '../../../../scripts/preview.ts'
import type { inspection3D, Stage3D } from '@automataframework/3d'

type Studio = {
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
for (const backend of ['webgl2', 'webgpu'])
  test('RST-68 figure controls and inspection on ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('figure')
    await buildFigure(folder)
    await page.route('http://localhost/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(1) || 'index.html') }),
    )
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
    const header = page.locator('header')
    const surface = (name: string) => page.getByRole('button', { name, exact: true })
    async function open(query: string, name: string) {
      await page.goto('http://localhost/' + query)
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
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
    await expect(surface('Bare')).toHaveAttribute('aria-pressed', 'true')
    await surface('Splat').tap()
    await expect(surface('Splat')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('KeyV')
    await expect(surface('Compare')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Space')
    await expect(header).toHaveText('Front')
    await page.getByText('View ↻').tap()
    await expect(header).toHaveText('Three-quarter')
    const pad = (button: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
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
      await expect.poll(yaw).not.toBe(0)
    }
    await drag()
    await page.keyboard.press('KeyC')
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
  test('RST-43 and RST-88 Vintage cloth coverage and release on ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('figure')
    await buildFigure(folder)
    await page.route('http://localhost/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(1) || 'index.html') }),
    )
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
      const { stage } = host['__automata3D']
      const buttons = [...document.querySelectorAll('button')]
      const click = (label: string) => buttons.find((button) => button.textContent === label)!.click()
      async function frame() {
        host.advance()
        const { owner, colour } = await stage.readTargets3D()
        return { counts: [2, 3].map((id) => owner.filter((value) => value === id).length), colour }
      }
      click('Authored')
      const mesh = await frame()
      const next = await frame()
      click('Splat')
      const splat = await frame()
      const later = await frame()
      const name = stage.rendererName3D()
      const live = stage.gpuBytes3D()
      stage.release()
      return {
        name,
        mesh: mesh.counts,
        splat: splat.counts,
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
    for (const [index, count] of result.mesh.entries()) {
      expect(count).toBeGreaterThan(1000)
      expect(Math.abs(result.splat[index]! / count - 1), JSON.stringify(result)).toBeLessThanOrEqual(0.02)
    }
  })
}
