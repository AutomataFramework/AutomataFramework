import { expect, test } from '@playwright/test'
import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { openShaderPage, loadShaders } from '../../../../../scripts/shaders/page.ts'
import type * as Checks from '../../lib/planes.ts'

test.use({ launchOptions: chromium3DLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const)
  test.describe(api, () => {
    test.beforeEach(async ({ page }) => {
      if (api === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await openShaderPage(page)
    })
    test('planes mix display bytes, redraw one block and separate at depth without changing the game', async ({
      page,
    }) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      const checks = await loadShaders<typeof Checks>(page, 'packages/2d/tests/lib/planes.ts')
      const { plain, original, haze, ...result } = await checks.evaluate((value) => value.planesCheck())
      expect(errors).toEqual([])
      expect(result).toEqual({
        api,
        world: { x: 2, y: -1, z: 2 },
        back: { x: 16, y: 8 },
        unchanged: true,
        changed: [true, false],
        tiles: [
          [
            [255, 0, 0],
            [255, 255, 255],
          ],
          [
            [0, 0, 255],
            [255, 255, 255],
          ],
        ],
        order: [0, 0, 0],
        overlap: [
          [255, 0, 0],
          [0, 0, 255],
        ],
        layers: [
          [136, 26, 43],
          [0, 255, 0],
          [0, 0, 255],
        ],
      })
      expect(plain).toEqual(original)
      const mix = plain.map((byte, index) =>
        index % 4 === 3 || Math.floor(index / 4) % 96 >= 40 ? byte : Math.round((byte + [17, 51, 85][index % 4]!) / 2),
      )
      expect(haze).toEqual(mix)
    })
    test('a slow camera shifts each plane by whole pixels for 600 frames with zero shimmer', async ({ page }) => {
      test.setTimeout(180000)
      const checks = await loadShaders<typeof Checks>(page, 'packages/2d/tests/lib/planes.ts')
      expect(await checks.evaluate((value) => value.slowCamera())).toEqual({ api, shimmer: 0 })
    })
  })
