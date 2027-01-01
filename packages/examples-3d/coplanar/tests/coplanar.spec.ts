import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Targets } from '@automataframework/3d'
import { buildCoplanar } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'coplanar-'))
  await buildCoplanar(folder)
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})

const range = (values: number[]) => Math.max(...values) - Math.min(...values)

type Browser = typeof globalThis & {
  __automata3D: { read(): Promise<Targets>; moveTo(x: number): void; rendererName3D(): string }
}

async function sweep() {
  const { read, moveTo } = (globalThis as Browser)['__automata3D']
  const samples = []
  for (const x of [-2, -1.75, -1.45, -1.2, -0.9, -0.6, -0.35, -0.1, 0, 0.2, 0.45, 0.75, 1, 1.3, 1.55, 1.85, 2]) {
    moveTo(x)
    // oxlint-disable-next-line no-await-in-loop -- read the frame at each camera stop.
    const { owner, colour, width, height } = await read()
    let panel = 0,
      wall = 0,
      light = 0
    for (let y = -20; y < 20; y++)
      for (let column = -40; column < 40; column++) {
        const index = (Math.floor(height / 2) + y) * width + Math.floor(width / 2) + column
        if (owner[index] === 10) panel++
        if (owner[index] === 3) wall++
        light += colour[4 * index]! + colour[4 * index + 1]! + colour[4 * index + 2]!
      }
    let floor = 0,
      sides = 0,
      gaps = 0,
      peak = 0
    function boundary(index: number, neighbour: number) {
      const other = owner[neighbour]
      if (other === 1) floor++
      else if (other === 4 || other === 6) sides++
      else if (other === 0) gaps++
      else return
      for (const pixel of [index, neighbour]) {
        const start = 4 * pixel
        peak = Math.max(peak, colour[start]!, colour[start + 1]!, colour[start + 2]!)
      }
    }
    for (let index = 0; index < owner.length; index++) {
      if (owner[index] !== 3) continue
      if (index % width) boundary(index, index - 1)
      if (index % width !== width - 1) boundary(index, index + 1)
      if (index + width < owner.length) boundary(index, index + width)
    }
    samples.push({ panel, wall, mean: light / (3 * 3200), floor, sides, gaps, peak })
  }
  return samples
}

test('the inlay stays steady in Modern and Vintage during a camera sweep', async ({ page }) => {
  test.setTimeout(240000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 640, height: 360 })
  await limitExtensions(page)
  const backend = process.env.COPLANAR_WEBGL2 ? 'webgl2' : 'webgpu'
  if (backend === 'webgl2')
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.route('http://localhost/coplanar/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(10) || 'index.html') }),
  )
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  async function compare(cull: string) {
    await page.goto('http://localhost/coplanar/' + (cull === 'off' ? '?cull=off' : ''))
    await button(/^(Tap|Click) to try$/).tap({ timeout: 120000 })
    await button('Start').tap()
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    async function capture(look: string) {
      await expect(page.getByRole('group', { name: 'Style: ' + look })).toBeVisible()
      const result = await page.evaluate(sweep)
      const directory = process.env.COPLANAR_SCREENSHOTS
      if (directory) {
        console.log(backend, look, cull, JSON.stringify(result))
        await page.screenshot({ path: join(directory, cull + look + '.png') })
        await page.setViewportSize({ width: 360, height: 640 })
        await page.evaluate(async () => {
          await (globalThis as Browser)['__automata3D'].read()
        })
        await page.screenshot({ path: join(directory, cull + look + '-portrait.png') })
        await page.setViewportSize({ width: 640, height: 360 })
      }
      return result
    }
    const modern = await capture('Modern')
    await button('Look').tap()
    return { modern, vintage: await capture('Vintage') }
  }
  const on = await compare('on')
  const off = await compare('off')
  expect(errors).toEqual([])
  for (const look of ['modern', 'vintage'] as const) {
    for (const [index, sample] of on[look].entries()) {
      expect(sample.floor).toBeGreaterThan(0)
      expect(sample.sides).toBeGreaterThan(0)
      expect(sample.gaps).toBe(0)
      expect(sample.peak).toBeLessThanOrEqual(200)
      expect(sample.peak).toBeLessThanOrEqual(off[look][index]!.peak + 10)
    }
    expect(on[look].every(({ panel }) => panel === 3200)).toBe(true)
    expect(range(on[look].map(({ mean }) => mean))).toBeLessThan(5)
    expect(range(off[look].map(({ wall }) => wall))).toBeGreaterThan(800)
    expect(range(off[look].map(({ mean }) => mean))).toBeGreaterThan(10)
  }
})
