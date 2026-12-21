import { glb, splatFile } from '../../lib/glb.ts'
import type { Footprint, RenderMixed } from './browser.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { compare } from '../../lib/fixture.ts'
import { reference, type Choice } from './fixture.ts'
import { statue } from './statue.ts'
import type { Targets3D } from '../../../src/index.ts'
declare global {
  interface Window {
    renderMixed: RenderMixed
    footprint: Footprint
  }
}
const decode = (data: string) => Uint8Array.from(Buffer.from(data, 'base64')).buffer
let built: Promise<string> | undefined
test.use({
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('3D-24 and 3D-25 mixed depth, owners and one-word switch', async ({ context }) => {
  const bytes = statue()
  const previous: Targets3D[] = []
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
