import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { heroFiles } from '../../../3d/tests/lib/figure-fixture.ts'
import { glb } from '../../../3d/tests/lib/glb.ts'
import { prepareYard } from '../../../../tests/looks/yard.ts'
import type { walk, switchFrames } from '../../../../tests/looks/look-browser.ts'
type Driver = { walk: typeof walk; switchFrames: typeof switchFrames }
test.use({
  deviceScaleFactor: 1,
  launchOptions: chromium3DLaunchOptions(),
})
async function setup(page: Page, folder?: string) {
  const code = await bundle(join(import.meta.dirname, '../../../../tests/looks/look-browser.ts'), undefined, [
    {
      name: 'yard',
      resolveId(name) {
        return name === '@automataframework/worlds/play'
          ? join(import.meta.dirname, '../../../worlds/src/play.ts')
          : null
      },
    },
  ])
  const data = heroFiles('mesh').set('crate.glb', glb())
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(1)
    if (!path) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
    if (path === 'look.js') return route.fulfill({ contentType: 'text/javascript', body: code })
    if (folder) return route.fulfill({ path: join(folder, path) })
    const body = data.get(path)
    return body ? route.fulfill({ body }) : route.fulfill({ status: 404 })
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (/validation error|invalid shader/i.test(message.text())) errors.push(message.text())
  })
  await page.goto('http://localhost/')
  return errors
}
test('RST-46 the Lantern Yard recording keeps every hash across tiers and switches', async ({ page }, info) => {
  test.setTimeout(180000)
  const root = info.outputPath('yard')
  prepareYard(root)
  const errors = await setup(page, root)
  const result = await page.evaluate(async () => {
    const path = './look.js'
    const driver: Driver = await import(path)
    return driver.walk()
  })
  expect(result.hashes).toHaveLength(91)
  for (const run of result.runs) expect(run).toEqual(result.hashes)
  expect(errors).toEqual([])
})
for (const backend of ['webgl2', 'webgpu'])
  test(`RST-113 RST-47 RST-60 RST-85 switch on the next frame and release both looks on ${backend}`, async ({
    page,
  }) => {
    test.setTimeout(120000)
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const errors = await setup(page)
    const result = await page.evaluate(async () => {
      const path = './look.js'
      const driver: Driver = await import(path)
      return driver.switchFrames()
    })
    expect(errors).toEqual([])
    expect(result.missing).toEqual([
      {
        pass: 'lighting',
        from: 'physical',
        to: 'retro',
        reason: 'No look of this game draws the physical light. Add createLook(modern) to looks.',
      },
    ])
    expect(result.native).toEqual({ kind: backend, counts: [0, 512, 0] })
    expect(new Set(result.edits).size).toBe(4)
    expect(result.closed).toBe(0)
    const first = result.frames[0]!
    for (const [i, frame] of result.frames.entries()) {
      expect(frame.hash).toBe(first.hash)
      expect(frame.point).toEqual(first.point)
      expect(frame.format).toEqual(['rgba8unorm', 'depth24plus', 'rgba8unorm'])
      expect(frame.owners.map((pixel) => pixel.id)).toEqual([82, 4302])
      for (const pixel of frame.owners) {
        expect(pixel.depth).toBeLessThan(1)
        expect(pixel.alpha).toBeGreaterThan(0)
      }
      expect(Math.abs(frame.bytes - result.frames[i % 2]!.bytes)).toBeLessThanOrEqual(1_000_000)
      if (i) expect(frame.colour).not.toEqual(result.frames[i - 1]!.colour)
    }
    for (const [before, after] of result.still) expect(after).toBe(before)
    for (const [before, after] of result.moving) expect(after).not.toBe(before)
  })
