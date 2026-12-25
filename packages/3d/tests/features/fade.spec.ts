import { limitExtensions } from '../../../../tests/lib/three-extensions.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import type { RenderFade } from './fade/browser.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { piece } from '../fixtures/orbit-room/piece.ts'
import { reference } from './fade/reference.ts'
import { compare } from '../lib/fixture.ts'
import type { Targets3D } from '../../src/index.ts'

declare global {
  interface Window {
    render: RenderFade
    allocations: { depth: number }
  }
}
test.use({
  browserName: 'chromium',
  deviceScaleFactor: 1,
  launchOptions: chromium3DLaunchOptions(),
})
const folder = join(import.meta.dirname, '../fixtures/orbit-room')
async function open(page: Page, backend: string, mode = '') {
  const code = await bundle(join(mode ? folder : join(import.meta.dirname, 'fade'), 'browser.ts'))
  await limitExtensions(page)
  await page.addInitScript((name) => {
    if (name === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
    const counts = (window.allocations = { depth: 0 })
    const prototype = WebGL2RenderingContext.prototype
    const allocate = prototype.texStorage2D
    prototype.texStorage2D = function (...args) {
      if (
        args[3] === 320 &&
        args[4] === 240 &&
        (args[2] === this.DEPTH_COMPONENT24 || args[2] === this.DEPTH24_STENCIL8)
      )
        counts.depth++
      return allocate.apply(this, args)
    }
    if (navigator.gpu) {
      const create = GPUDevice.prototype.createTexture
      GPUDevice.prototype.createTexture = function (options) {
        const size = options.size as GPUExtent3DDict
        if (options.format.startsWith('depth') && size.width === 320 && size.height === 240) counts.depth++
        return create.call(this, options)
      }
    }
  }, backend)
  await page.route('http://localhost/**', (route) => {
    const url = route.request().url()
    if (url.endsWith('.glb')) return route.fulfill({ body: piece() })
    if (url.endsWith('.js')) return route.fulfill({ contentType: 'text/javascript', body: code })
    return route.fulfill({
      contentType: 'text/html',
      body: mode
        ? readFileSync(join(folder, 'index.html'), 'utf8')
        : '<body><script type="module" src="/main.js"></script></body>',
    })
  })
  await page.goto('http://localhost/?' + mode)
}
const decode = (value: string) => Uint8Array.from(Buffer.from(value, 'base64')).buffer
test('CAM-77 to CAM-79 solid targets, single blend and ink on both backends', async ({ context }) => {
  const expected = await reference(0.5)
  let previous: Targets3D | undefined
  async function check(name: string) {
    const page = await context.newPage()
    await open(page, name)
    await page.waitForFunction(() => !!window.render)
    async function render(weight: number | null, splats = false) {
      const result = await page.evaluate(([value, useSplats]) => window.render(value, useSplats), [
        weight,
        splats,
      ] as const)
      expect(result.backend).toBe(name)
      return {
        width: result.width,
        height: result.height,
        colour: new Uint8Array(decode(result.colour)),
        owner: new Uint16Array(decode(result.owner)),
        depth: new Float32Array(decode(result.depth)),
        pixels: new Uint8Array(decode(result.pixels)),
      }
    }
    const solid = await render(1)
    expect(await render(null)).toEqual(solid)
    const bare = await render(0)
    expect(await render(-1)).toEqual(bare)
    expect(await page.evaluate(() => window.allocations)).toEqual({ depth: 1 })
    async function verify(splats: boolean) {
      const opaque = splats ? await render(1, true) : solid
      const half = await render(0.5, splats)
      expect(half.owner).toEqual(bare.owner)
      expect(half.depth).toEqual(bare.depth)
      let error = 0,
        outline = 0,
        wall = 0
      const ink = (index: number) =>
        half.pixels[index * 4] === 16 && half.pixels[index * 4 + 1] === 15 && half.pixels[index * 4 + 2] === 32
      half.owner.forEach((owner, index) => {
        if (opaque.owner[index] === 3) wall++
        if (!owner) {
          const neighbours = [index - 1, index + 1, index - half.width, index + half.width]
          if (neighbours.some((other) => bare.owner[other] === 1)) {
            if (!ink(index)) throw new Error('Gap in player outline')
            outline++
          } else if (neighbours.every((other) => !bare.owner[other]) && ink(index))
            throw new Error('Unexpected wall ink')
        }
        for (let channel = index * 4; channel < index * 4 + 4; channel++)
          error = Math.max(
            error,
            Math.abs(half.colour[channel]! - (bare.colour[channel]! + opaque.colour[channel]!) / 2),
          )
      })
      expect(outline).toBeGreaterThan(100)
      expect(wall).toBeGreaterThan(10000)
      expect(error).toBeLessThanOrEqual(2)
      return half
    }
    const half = await verify(false)
    expect(compare(half, expected)).toEqual({ owner: 0, depth: 0, colour: 0 })
    if (previous) expect(compare(half, previous)).toEqual({ owner: 0, depth: 0, colour: 0 })
    previous = half
    await verify(true)
    expect(await page.evaluate(() => window.allocations)).toEqual({ depth: 2 })
    await page.close()
  }
  await check('webgl2')
  await check('webgpu')
})

test('CAM-81 walk behind a fading wall', async ({ context }, info) => {
  async function walk(backend: string, mode: string) {
    const page = await context.newPage()
    await open(page, backend, 'wall=' + mode)
    await page.waitForFunction(() => !!window.walk)
    const advance = (ticks: number) => page.evaluate((count) => window.walk(count), ticks)
    async function shot(label: string) {
      const body = await page.screenshot({
        path: info.outputPath([info.project.name, backend, mode, label].join('-') + '.png'),
      })
      await info.attach([info.project.name, backend, mode, label].join('-'), { body, contentType: 'image/png' })
    }
    await page.keyboard.down('KeyD')
    const { weights } = await advance(120)
    const start = weights.findIndex((weight) => weight < 1)
    expect(start).toBeGreaterThan(0)
    expect(weights.slice(start, start + 12)).toEqual(Array.from({ length: 12 }, (_, index) => (11 - index) / 12))
    const rise = weights.findIndex((weight, index) => weight > 0 && weights[index - 1] === 0)
    expect(rise).toBeGreaterThan(start + 17)
    expect(weights.slice(rise, rise + 12)).toEqual(Array.from({ length: 12 }, (_, index) => (index + 1) / 12))
    await page.reload()
    await page.waitForFunction(() => !!window.walk)
    await page.keyboard.down('KeyD')
    // The first entry in weights is tick one, so start ticks precede the first partial weight.
    const solid = await advance(start)
    expect(solid.backend).toBe(backend)
    if (backend === 'webgl2')
      expect(await page.evaluate(() => (Reflect.get(window, 'askedExtensions') as Set<string>).size)).toBeGreaterThan(0)
    expect(solid.weights.at(-1)).toBe(1)
    await shot('solid')
    expect((await advance(6)).weights.at(-1)).toBe(0.5)
    await shot('half')
    expect((await advance(16)).weights.at(-1)).toBe(0)
    await shot('gone')
    await page.close()
  }
  await walk('webgl2', 'mesh')
  await walk('webgpu', 'mesh')
  await walk('webgl2', 'splat')
  await walk('webgpu', 'splat')
})

test('RST-13 props fade without pulling in the camera and stop the capsule', async ({ context }, info) => {
  async function check(backend: string) {
    const page = await context.newPage()
    await open(page, backend, 'frames&obstacle=all')
    await page.waitForFunction(() => !!window.obstacleFrame)
    const frame = (ticks: number) => page.evaluate((count) => window.obstacleFrame(count), ticks)
    const shot = async (label: string) => {
      const body = await page.screenshot()
      await info.attach(backend + '-' + label, { body, contentType: 'image/png' })
      return body
    }
    const half = await frame(5)
    expect(half.backend).toBe(backend)
    expect(half).toMatchObject({ length: 6, orbit: 5 })
    expect(half.fades).toEqual({ post: 0.5, railing: 0.5, trunk: 0.5 })
    expect(half.orbitFades).toEqual(half.fades)
    const partial = await shot('half')
    const gone = await frame(6)
    expect(gone).toMatchObject({ length: 6, orbit: 5 })
    expect(gone.fades).toEqual({ post: 0, railing: 0, trunk: 0 })
    expect(gone.orbitFades).toEqual(gone.fades)
    expect(gone.visible).toEqual([])
    expect((await shot('gone')).equals(partial)).toBe(false)
    await page.keyboard.down('KeyD')
    await frame(24)
    await page.keyboard.up('KeyD')
    const clear = await frame(25)
    expect(clear).toMatchObject({ length: 6, orbit: 5 })
    expect(clear.fades).toEqual({})
    expect(clear.orbitFades).toEqual({})
    expect(clear.visible).toEqual([10, 11, 12])
    await shot('clear')

    async function walkInto(name: string, nearFace: number) {
      await page.goto('http://localhost/?frames&obstacle=' + name)
      await page.waitForFunction(() => !!window.obstacleFrame)
      const before = await frame(12)
      expect(before.backend).toBe(backend)
      if (name === 'wall') {
        expect(before.length).toBeLessThan(2)
        expect(before.orbit).toBeLessThan(2)
        expect(before.fades).toEqual({})
        expect(before.orbitFades).toEqual({})
      } else {
        expect(before).toMatchObject({ length: 6, orbit: 5 })
        expect(before.fades).toEqual({ [name]: 0 })
        expect(before.orbitFades).toEqual(before.fades)
      }
      await page.keyboard.down('KeyS')
      const contact = await frame(65)
      const held = await frame(60)
      await page.keyboard.up('KeyS')
      expect(contact.z).toBeCloseTo(nearFace - 0.3, 1)
      expect(held.z).toBeCloseTo(contact.z, 2)
    }
    await walkInto('post', 1.05)
    await walkInto('railing', 1.85)
    await walkInto('trunk', 2.9)
    await walkInto('wall', 1.85)
    await page.close()
  }
  await check('webgl2')
  await check('webgpu')
})
