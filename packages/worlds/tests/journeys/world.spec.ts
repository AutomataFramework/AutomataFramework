import { deliveries } from '../features/brains-3d/resident.ts'
import { test, expect, chromium, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { compileSvelte } from '../../../shell/tests/lib/compile-svelte.ts'
import { compare } from '../../../3d/tests/lib/fixture.ts'
import type { Targets3D } from '../../../3d/src/index.ts'
import { tree } from '../fixtures/harbour/tree.ts'
const decode = (data: string) => Uint8Array.from(Buffer.from(data, 'base64')).buffer
const folder = join(import.meta.dirname, '../fixtures/harbour')
let code: Promise<string> | undefined
async function open(page: Page, mode: string) {
  const body = await (code ??= bundle(join(folder, 'browser.ts'), undefined, [compileSvelte]))
  page.on('pageerror', (error) => {
    throw error
  })
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/tree.glb') return route.fulfill({ body: tree() })
    if (path === '/main.js') return route.fulfill({ body, contentType: 'text/javascript' })
    return route.fulfill({ body: readFileSync(join(folder, 'index.html')), contentType: 'text/html' })
  })
  await page.goto('http://localhost/?' + mode)
}
test('PHY-79 walk the quay to the gate and open the harbour map', async ({ page }, info) => {
  await open(page, 'frames')
  await page.waitForFunction(() => !!window.harbourFrame)
  await expect(page.locator('canvas')).toHaveCSS('image-rendering', 'pixelated')
  await page.keyboard.down('ArrowRight')
  async function capture(seconds: number) {
    const x = await page.evaluate((time) => window.harbourFrame(time), seconds)
    const shot = await page.screenshot({ path: info.outputPath(seconds + 's.png') })
    return { x, shot }
  }
  const walking = await capture(0.5)
  expect(walking.x).toBeGreaterThan(1)
  const gate = await capture(3)
  expect(gate.x).toBeGreaterThan(6)
  expect(gate.x).toBeLessThan(7)
  expect(gate.shot.equals(walking.shot)).toBe(false)
  await page.keyboard.up('ArrowRight')
  await page.getByRole('button', { name: 'Map', exact: true }).click()
  const panel = page.locator('main')
  await expect(panel.getByRole('button', { name: 'Quay', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Yard', exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('map.png') })
  await panel.getByRole('button', { name: 'Yard', exact: true }).click()
  await expect(panel.locator('article strong')).toHaveText('Yard')
  await page.getByRole('button', { name: 'Close map' }).click()
  await expect(panel).toBeHidden()
})
test('PHY-78 the nearer tree or wall owns each interior pixel on both backends', async () => {
  const browser = await chromium.launch({
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const context = await browser.newContext()

    async function render(backend: string) {
      const page = await context.newPage()
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await open(page, 'depth')
      await page.waitForFunction(() => !!window.overlap)
      async function frame(front: boolean): Promise<Targets3D> {
        const result = await page.evaluate((value) => window.overlap(value), front)
        expect(result.backend).toBe(backend)
        const { width, height } = result
        const owner = new Uint16Array(decode(result.owner))
        expect(result.expected).toBeGreaterThan(0)
        expect(owner[(width * height) / 2 + width / 2]).toBe(result.expected)
        return {
          width,
          height,
          owner,
          depth: new Float32Array(decode(result.depth)),
          colour: new Uint8Array(decode(result.colour)),
        }
      }
      const treeFirst = await frame(false)
      const wallFirst = await frame(true)
      const centre = (treeFirst.width * (treeFirst.height + 1)) / 2
      expect(wallFirst.depth[centre]!).toBeLessThan(treeFirst.depth[centre]!)
      await page.close()
      return [treeFirst, wallFirst] as const
    }
    const gl = await render('webgl2')
    const gpu = await render('webgpu')
    for (const index of [0, 1] as const)
      expect(compare(gl[index], gpu[index])).toEqual({ depth: 0, owner: 0, colour: 0 })
  } finally {
    await browser.close()
  }
})

test('PHY-56 a townsperson walks around the closed gate and through the open gate', async ({ page }) => {
  await open(page, 'deliveries')
  await page.waitForFunction(() => !!window.deliveries)
  const expected = [
    ['quay', 'bypass', 'yard'],
    ['quay', 'gate', 'yard'],
  ]
  async function checkRoutes() {
    expect(await deliveries()).toEqual(expected)
    expect(await page.evaluate(() => window.deliveries())).toEqual(expected)
  }
  await checkRoutes()
  await checkRoutes()
})
