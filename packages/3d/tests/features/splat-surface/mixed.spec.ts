import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { glb, splatFile } from '../../lib/glb.ts'
import type { Footprint, RenderMixed } from './browser.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { compare } from '../../lib/fixture.ts'
import { reference, type Choice } from './fixture.ts'
import { statue } from './statue.ts'
import type { Targets } from '../../../src/index.ts'
declare global {
  interface Window {
    renderMixed: RenderMixed
    footprint: Footprint
  }
}
const decode = (data: string) => Uint8Array.from(Buffer.from(data, 'base64')).buffer
let built: Promise<string> | undefined
test.use({
  launchOptions: chromium3DLaunchOptions(),
})
test('3D-24 and 3D-25 mixed depth, owners and one-word switch', async ({ context }) => {
  const bytes = statue()
  const previous: Targets[] = []
  async function check(backend: string) {
    let firstOwner: Uint16Array | undefined
    const page = await context.newPage()
    await page.route('http://localhost/**', (route) =>
      route.request().url().endsWith('.glb')
        ? route.fulfill({ body: bytes })
        : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' }),
    )
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await (built ??= bundle(join(import.meta.dirname, 'browser.ts'))),
    })
    await page.waitForFunction(() => !!window.renderMixed)
    async function render(index: number, choice: Choice) {
      const front = index === 3
      const result = await page.evaluate(([near, mode]) => window.renderMixed(near, mode), [front, choice] as const)
      expect(result.backend).toBe(backend)
      const actual = {
        width: 320,
        height: 180,
        depth: new Float32Array(decode(result.depth)),
        owner: new Uint16Array(decode(result.owner)),
        colour: new Uint8Array(decode(result.colour)),
      }
      const expected = await reference(front, false, choice, async () => new Blob([new Uint8Array(bytes)]))
      expect(compare(actual, expected)).toEqual({ owner: 0, depth: 0, colour: 0 })
      if (previous[index]) expect(compare(actual, previous[index])).toEqual({ owner: 0, depth: 0, colour: 0 })
      else previous.push(actual)
      if (index === 0) firstOwner = actual.owner
      if (index === 1) {
        // The statue's solid torso covers the crate on the left and the background on the right.
        let holes = 0
        for (let y = 70; y <= 114; y++)
          for (let x = 159; x <= 198; x++) if (actual.owner[y * actual.width + x] !== 82) holes++
        expect(holes).toBe(0)
        expect(actual.owner).not.toEqual(firstOwner)
        expect(actual.owner[30 * 320 + 175]).toBe(82)
      }
      if (index === 2) expect(actual.owner).toEqual(firstOwner)
      if (index === 2) expect(actual.owner[30 * 320 + 175]).toBe(0)
      if (process.env.MIXED_SHOTS && choice === 'splat')
        await page
          .locator('canvas')
          .screenshot({ path: join(process.env.MIXED_SHOTS, backend + '-' + (front ? 'crate' : 'statue') + '.png') })
    }
    await render(0, 'default')
    await render(1, 'splat')
    await render(2, 'mesh')
    await render(3, 'splat')
    const single = glb(splatFile([0, 0, 0], false, true))
    await page.route('**/dual.glb', (route) => route.fulfill({ body: single }))
    const footprint = await page.evaluate(() => window.footprint())
    expect(footprint.near).toBe(0)
    expect(footprint.behind).toBe(0)
    expect(footprint.outside).toBe(0)
    expect(footprint.close).toBeGreaterThan(0.03)
    expect(footprint.close).toBeLessThan(0.1)
    expect(footprint.partial).toBeGreaterThan(0)
    expect(footprint.partial).toBeLessThan(footprint.close)
    expect(footprint.whole).toBeGreaterThan(100)
    expect(footprint.unchanged).toBe(true)
    expect(footprint.opacity).toEqual([1, 0.75, 0.5, 0.25, 0, 0])
    for (const [index, value] of footprint.opacity.entries())
      if (index) expect(Math.abs(value - footprint.opacity[index - 1]!)).toBeLessThanOrEqual(0.26)
    expect(footprint.pixelDelta).toBeLessThanOrEqual(200)
    expect(footprint.cellDelta).toBeLessThanOrEqual(50)
    const { radii } = footprint
    expect(radii.at(-1)).toBe(0)
    expect(radii[0]).toBeGreaterThan(0.35)
    for (const [index, radius] of radii.entries()) {
      if (index <= 18) expect(radius).toBeCloseTo(0.45 * Math.sqrt(0.75), 2)
      expect(radius).toBeLessThanOrEqual(0.45)
      if (index) expect(radius - radii[index - 1]!).toBeLessThanOrEqual(0.45)
    }
    await page.close()
  }
  await check('webgl2')
  await check('webgpu')
})
test('missing model on HTTP 404', async ({ page }) => {
  await page.route('http://localhost/**', (route) =>
    route.request().url().endsWith('.glb')
      ? route.fulfill({ status: 404, body: 'missing' })
      : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('http://localhost/')
  await page.addScriptTag({
    type: 'module',
    content: await (built ??= bundle(join(import.meta.dirname, 'browser.ts'))),
  })
  await page.waitForFunction(() => !!window.renderMixed)
  await expect(page.evaluate(() => window.renderMixed(false, 'default'))).rejects.toThrow('dual.glb is missing.')
})
