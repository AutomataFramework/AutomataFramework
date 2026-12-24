import { expect, test, type Page } from '@playwright/test'
import { threeExtensions } from '../../../../../tests/lib/three-extensions.ts'
import { openRenderPage, renderLaunchOptions, run } from '../../lib/render-page.ts'
import type * as Checks from './owner-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
type OwnerChecks = typeof Checks
const open = (page: Page, hidden?: Parameters<typeof openRenderPage>[2]) =>
  openRenderPage(page, new URL('./owner-page.ts', import.meta.url), hidden)

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ': 40 renderers on new canvases leave nothing behind', async ({ page }) => {
    const errors = await open(page)
    expect(await run<OwnerChecks, 'newCanvases'>(page, 'newCanvases', api)).toEqual({
      left: {},
      library: { attributes: 0, textures: 0, programs: 0, renderTargets: 0 },
      colours: ['51,102,153,255'],
    })
    expect(errors).toEqual([])
  })

  test(api + ': 40 runs on one canvas keep one renderer and its counts', async ({ page }) => {
    const errors = await open(page)
    const { first, last, same, loaded, reopened } = await run<OwnerChecks, 'oneCanvas'>(page, 'oneCanvas', api)
    expect(last).toEqual(first)
    expect(same).toBe(true)
    expect(loaded).toBe(true)
    expect(reopened).toMatch(/used up by RenderOwner.destroy\(\).*shutdown\(\)/)
    expect(errors).toEqual([])
  })

  test(api + ': the library opens one canvas again after dispose alone', async ({ page }) => {
    const errors = await open(page)
    const colours = await run<OwnerChecks, 'disposeAlone'>(page, 'disposeAlone', api)
    expect(colours).toEqual([colours[0], colours[0], colours[0]])
    expect(colours[0]?.[0]).toBe(255)
    expect(errors).toEqual([])
  })

  test(api + ': Renderer.destroy returns at once, and a failed end is reported once', async ({ page }) => {
    const errors = await open(page)
    const { returned, reopened, same, ended } = await run<OwnerChecks, 'endings'>(page, 'endings', api)
    expect(returned).toBe(true)
    expect(reopened).toMatch(/used up/)
    expect(same).toBe(true)
    expect(ended).toBe('the device was busy')
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/did not end cleanly.*the device was busy/s)
  })

  test(api + ': a pick reads every owner id and leaves the main picture alone', async ({ page }) => {
    const errors = await open(page)
    expect(await run<OwnerChecks, 'pick'>(page, 'pick', api)).toEqual({
      wrong: 0,
      deep: 0,
      mainChanged: 0,
      tooBig: '"crate" has the owner id 65536. An owner id is a whole number from 0 to 65,535.',
    })
    expect(errors).toEqual([])
  })

  test(api + ': colours reach the picture as they were given', async ({ page }) => {
    const errors = await open(page)
    const { palette, half, tint } = await run<OwnerChecks, 'givenColours'>(page, 'givenColours', api)
    expect(palette).toBe(0)
    expect(half).toBeGreaterThanOrEqual(110)
    expect(half).toBeLessThanOrEqual(145)
    expect(tint).toBe(128)
    expect(errors).toEqual([])
  })

  test(api + ': pictures of every shape are written, sampled and counted', async ({ page }) => {
    const errors = await open(page)
    const { errors: refused, ...result } = await run<OwnerChecks, 'pictures'>(page, 'pictures', api)
    expect(result).toEqual({
      copied: 0,
      own: 0,
      levels: [10, 200],
      layers: [50, 150],
      // The library mirrors x, so +x reads the second side.
      sides: [60, 20, 100, 220],
      clamped: 200,
      repeated: 0,
      smooth: 100,
      bitmap: 0,
      floats: [64, 128, 191, 255],
      // The target, flat, two levels, three layers, six sides, four pairs of texels, the bitmap and the floats.
      bytes: 60 + 60 + 20 + 12 + 24 + 3 * 8 + 60 + 16,
      left: { textures: 0, buffers: 0 },
    })
    expect(refused).toEqual([
      '"flat" takes 60 bytes here and got 4.',
      '"flat" has no layer 1 with mip level 0.',
      '"flat" has no layer -1 with mip level 0.',
      '"flat" has no layer 0.5 with mip level 0.',
      '"out" is drawn by the GPU. Only a picture with neither "target" nor "storage" is written.',
      'A picture in depth24plus is drawn. Give its use as "target".',
      'A picture that is drawn is flat and has one size.',
    ])
    expect(errors).toEqual([])
  })

  test(api + ': a buffer keeps its own numbers and takes a change in part', async ({ page }) => {
    const errors = await open(page)
    expect(await run<OwnerChecks, 'givenBuffers'>(page, 'givenBuffers', api)).toEqual({
      before: [255, 0, 0, 0],
      after: [255, 255, 255, 0],
      bytes: 60,
      freed: 48,
      error: '"corners" holds 48 bytes in steps of 4. It cannot take 8 at 44.',
    })
    expect(errors).toEqual([])
  })

  test(api + ': a view keeps the picture of the frame before', async ({ page }) => {
    const errors = await open(page)
    expect(await run<OwnerChecks, 'views'>(page, 'views', api)).toEqual({
      start: { size: [50, 25], before: true },
      kept: true,
      turns: true,
      different: true,
      bytes: 2 * 50 * 25 * 8,
      forgotten: true,
      resized: true,
      missing: 'No target is named "fog". The view has: light.',
      empty: 0,
    })
    expect(errors).toEqual([])
  })

  test(api + ': the renderer says what runs it and draws with no hidden target', async ({ page }) => {
    const errors = await open(page)
    const { runs, name, limits, features, canvasTarget } = await run<OwnerChecks, 'gpu'>(page, 'gpu', api)
    expect(runs).toBe(api)
    expect(name).not.toBe('')
    expect(limits.maxTextureSize).toBeGreaterThanOrEqual(2048)
    expect(limits.maxColourTargets).toBeGreaterThanOrEqual(4)
    expect(limits.storageBuffers > 0).toBe(api === 'webgpu')
    expect(features).toBeGreaterThan(0)
    expect(canvasTarget).toBe(false)
    expect(errors).toEqual([])
  })
}

for (const [api, hidden] of [
  ['webgpu', []],
  ['webgl2', []],
  ['webgl2', ['OES_draw_buffers_indexed']],
  ['webgl2', 'all'],
] as const)
  test(`${api}, hiding ${String(hidden) || 'nothing'}: a clear thing keeps the id of the solid thing behind it`, async ({
    page,
  }) => {
    const errors = await open(page, hidden)
    expect(await run<OwnerChecks, 'blendedPick'>(page, 'blendedPick', api)).toEqual({
      ids: [300],
      clear: [160, 32, 32],
      glow: [65, 96, 64],
    })
    expect(errors).toEqual([])
  })

test('WebGL2 draws the same with every extension hidden, and asks only for the recorded names', async ({
  page,
  context,
}) => {
  const plain = await context.newPage()
  await open(plain)
  const errors = await open(page, 'all')
  const checks = ['pick', 'givenColours', 'givenBuffers', 'pictures'] as const
  for (const check of checks) {
    // oxlint-disable-next-line no-await-in-loop -- one page draws at a time
    const expected = await run<OwnerChecks, typeof check>(plain, check, 'webgl2')
    // oxlint-disable-next-line no-await-in-loop
    const found = await run<OwnerChecks, typeof check>(page, check, 'webgl2')
    expect(found, check).toEqual(expected)
  }
  expect(errors).toEqual([])
  const asked = await plain.evaluate(() => [
    ...(globalThis as unknown as { askedExtensions: Set<string> }).askedExtensions,
  ])
  expect(asked.toSorted()).toEqual([...threeExtensions].toSorted())
  const unknown = await page.evaluate(() => {
    try {
      document.createElement('canvas').getContext('webgl2')!.getExtension('EXT_texture_norm16')
      return 'nothing was thrown'
    } catch (error) {
      return (error as Error).message
    }
  })
  expect(unknown).toBe('The page asked WebGL2 for EXT_texture_norm16, which is not on the recorded list.')
})
