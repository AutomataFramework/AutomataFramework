import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { start, resume } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildSectors } from '../../../../scripts/preview.ts'
import type { Stage3D, Targets3D } from '@automataframework/3d'
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    inspect: ReturnType<typeof import('@automataframework/vintage-3d').vintageInspection3D>
    stage: Stage3D
    read(): Promise<Targets3D>
    yaw(): number
    rendererName3D(): string
  }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-22, RST-67, RST-68, RST-87 explore Lantern Hall on ' + backend, async ({ page }, info) => {
    test.setTimeout(360000)
    const folder = info.outputPath('sectors')
    await buildSectors(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/sectors/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(9) || 'index.html') }),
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
    await page.goto('http://localhost/sectors/?touch')
    await start(page)
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    const canvas = page.locator('canvas').first()
    const sample = () =>
      page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const { width, height, owner, colour } = await (globalThis as Browser)['__automata3D'].read()
        const { owners } = await (await fetch('built/hall/world.json')).json()
        const wall = owners['hall-0']
        // Compare the crate body with wall pixels on the same rows within 36 native pixels.
        const neighbours = new Set<number>()
        const crate: number[] = []
        owner.forEach((id, i) => {
          if (id !== 1000) return
          crate.push(i)
          for (let offset = -36; offset <= 36; offset++)
            if (owner[i + offset] === wall && Math.floor(i / width) === Math.floor((i + offset) / width))
              neighbours.add(i + offset)
        })
        const mean = (indices: number[]) =>
          indices.reduce(
            (sum, i) => sum + 0.2126 * colour[4 * i]! + 0.7152 * colour[4 * i + 1]! + 0.0722 * colour[4 * i + 2]!,
            0,
          ) / indices.length
        return {
          width,
          height,
          crate: mean(crate),
          wall: mean([...neighbours]),
          count: neighbours.size,
          figure: owner.filter((id) => id === 60001).length,
        }
      })
    const check = async (name: string) => {
      await expect(page.locator('.chip.text')).toContainText(name)
      const picture = await sample()
      const portrait = page.viewportSize()!.height > page.viewportSize()!.width
      expect([picture.width, picture.height]).toEqual(portrait ? [360, 640] : [640, 360])
      expect(picture.figure).toBeGreaterThan(500)
      expect(picture.count).toBeGreaterThan(100)
      expect(picture.wall).toBeGreaterThan(20)
      expect(Math.abs(picture.crate / picture.wall - 1)).toBeLessThan(0.1)
    }
    const pad = (button: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, button)
    // Keep the original 16:9 (or 9:16) render target inside the shell's top and bottom bars.
    const { width, height } = page.viewportSize()!
    const renderSize = height > width ? { width: 360, height: 640 } : { width: 1280, height: 720 }
    // The controls bar grows taller when the tablet narrows to the portrait target.
    if (width !== renderSize.width) {
      await page.setViewportSize({ width: renderSize.width, height })
      await page.evaluate(() => new Promise(requestAnimationFrame))
    }
    const chrome = height - (await canvas.boundingBox())!.height
    await page.setViewportSize({ ...renderSize, height: renderSize.height + Math.round(chrome) })
    // Wait for layout before the first frame check. Read both dimensions from that same frame.
    await page.waitForFunction((size) => {
      const element = document.querySelector('canvas')
      return element?.clientWidth === size.width && element.clientHeight === size.height
    }, renderSize)
    await check('entrance')
    await page.getByRole('button', { name: 'View', exact: true }).tap()
    await check('west-view')
    await page.keyboard.press('KeyV')
    await check('east-view')
    await pad(4)
    await check('gallery')
    await pad(-1)
    await page.getByRole('button', { name: 'View', exact: true }).tap()
    await expect(page.locator('.chip.text')).toContainText('terrace')
    const terrace = await page.evaluate(async () => {
      const { inspect, read } = (globalThis as Browser)['__automata3D']
      await new Promise(requestAnimationFrame)
      const { owners } = await (await fetch('built/hall/world.json')).json()
      const floor = owners['terrace-floor']
      const live = (await read()).owner.filter((id) => id === floor).length
      const frame = await inspect.render({ station: 'terrace', layers: true, offset: 0 })
      if (!('layers' in frame)) throw Error('Missing inspection layers')
      const ids = frame.layers.ownerIds
      const boxes: [string, number, number, number][] = await (await fetch('content/fixtures.json')).json()
      const bottom =
        1000 + boxes.findIndex(([material, x, y, z]) => material === 'slate' && x === 2 && y < 0 && z === -3)
      inspect.release()
      return { live, floor: ids.filter((id) => id === floor).length, shaft: ids.filter((id) => id === bottom).length }
    })
    expect(terrace.live).toBeGreaterThan(10000)
    expect(terrace.floor).toBeGreaterThan(30000)
    expect(terrace.shaft).toBeGreaterThan(3000)
    await page.getByRole('button', { name: 'Sky', exact: true }).tap()
    await expect(page.locator('.chip.text')).toContainText('dusk')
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
    await expect(page.locator('.chip.text')).toContainText('Vintage')
    // Resume can show the HUD before play has consumed its first input.
    const resumed = await page.evaluate(() => window['__automata'].state().tick)
    await page.waitForFunction((tick) => window['__automata'].state().tick > tick, resumed)
    await page.keyboard.down('KeyT')
    await expect(page.locator('.chip.text')).toContainText('Plain', { timeout: 60000 })
    await page.keyboard.up('KeyT')
    // Let the game read the release so the next style change is a distinct press.
    const pressed = await page.evaluate(() => window['__automata'].state().tick)
    await page.waitForFunction((tick) => window['__automata'].state().tick > tick, pressed)
    await page.keyboard.down('KeyT')
    await expect(page.locator('.chip.text')).toContainText('Vintage', { timeout: 60000 })
    await page.keyboard.up('KeyT')
    expect(errors).toEqual([])
  })
}

test('RST-22 the true-colour hall agrees off edges in both orientations', async ({ context }, info) => {
  test.setTimeout(300000)
  const folder = info.outputPath('sectors')
  await buildSectors(folder)
  async function sample(backend: string) {
    const page = await context.newPage()
    page.setDefaultTimeout(60000)
    await page.route('http://localhost/sectors/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(9) || 'index.html') }),
    )
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.goto('http://localhost/sectors/?touch')
    await page.getByRole('button', { name: /^(Tap|Click) to try$/ }).tap()
    await page.getByRole('button', { name: 'Start', exact: true }).tap()
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    async function frame(width: number, height: number) {
      const result = await page.evaluate(
        async (size) => {
          const tools = (globalThis as Browser)['__automata3D']
          tools.stage.limitPixelRatio(1)
          tools.stage.fit(size.width, size.height)
          const native = await tools.read()
          return {
            backend: tools.rendererName3D(),
            width: native.width,
            height: native.height,
            colour: native.colour.toBase64(),
            owner: new Uint8Array(native.owner.buffer).toBase64(),
          }
        },
        { width, height },
      )
      expect([result.width, result.height]).toEqual([width, height])
      expect(result.backend).toBe(backend)
      const colour = Buffer.from(result.colour, 'base64')
      const owner = new Uint16Array(Uint8Array.from(Buffer.from(result.owner, 'base64')).buffer)
      expect(new Set(owner.map((_, i) => colour.readUInt16BE(i * 4))).size).toBeGreaterThan(256)
      return { width, colour, owner }
    }
    const landscape = await frame(640, 360)
    const portrait = await frame(360, 640)
    await page.close()
    return { landscape, portrait }
  }
  const gl = await sample('webgl2')
  const gpu = await sample('webgpu')
  for (const orientation of ['landscape', 'portrait'] as const) {
    const { owner, width, colour } = gl[orientation]
    const other = gpu[orientation]
    const neighbours = [-1, 1, -width, width]
    let different = 0
    owner.forEach((id, i) => {
      if (neighbours.some((delta) => owner[i + delta] !== id)) return
      if (other.owner[i] !== id || [0, 1, 2].some((c) => Math.abs(colour[4 * i + c]! - other.colour[4 * i + c]!) > 1))
        different++
    })
    expect(different, orientation).toBeLessThan(100)
  }
})
