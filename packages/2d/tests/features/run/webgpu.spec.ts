import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { openShaderPage, loadShaders } from '../../../../../scripts/shaders/page.ts'
import type * as Quads from '../../lib/quad-checks.ts'
import type * as Layers from '../../lib/layers.ts'
import { cardChecks, changingLabels } from '../../lib/card-checks.ts'
import { openTwoDPage } from '../../lib/browser-page.ts'
import { expect, test } from '@playwright/test'
import { openRunPage } from './run-page.ts'

test.use({
  launchOptions: chromium3DLaunchOptions(),
})

test('with WebGPU on, the game draws with WebGPU, and keeps drawing its shape', async ({ page }) => {
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runGame()]))
  await page.waitForFunction(() => window.games[0]?.ready)
  const first = await page.evaluate(() => window.games[0]?.stats())
  expect(first?.renderer).toBe('webgpu')
  await page.waitForFunction((ticks) => (window.games[0]?.stats().ticks ?? 0) > ticks + 10, first?.ticks ?? 0)
  expect((await page.evaluate(() => window.games[0]?.stats()))?.calls).toEqual({ rect: 1 })
})

for (const api of ['webgpu', 'webgl2'] as const)
  test.describe(api, () => {
    test.beforeEach(async ({ page }) => {
      if (api === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    })
    test('one draw per atlas run blends in display values and preserves soft letter edges', async ({ page }) => {
      await openTwoDPage(page, 160, 48)
      const { grey, edge, ...result } = await page.evaluate(cardChecks)
      expect(result).toEqual({ api, drawCalls: 3, triangles: 204, errors: [0, 0] })
      expect(edge).toBeGreaterThan(28)
      expect(edge).toBeLessThan(100)
      for (const value of grey) {
        expect(value).toBeGreaterThanOrEqual(110)
        expect(value).toBeLessThanOrEqual(145)
      }
    })
    test('100 changing labels over 600 frames leave no word textures after shutdown', async ({ page }) => {
      test.setTimeout(180000)
      await openTwoDPage(page, 64, 48)
      const result = await page.evaluate(changingLabels)
      expect(result.api).toBe(api)
      expect(result.cached).toBe(128)
      expect(result.after).toEqual(result.before)
    })
    test('S29 cards cross a turned box and keep pixel art sharp over a perspective scene', async ({ page }) => {
      await openShaderPage(page)
      const module = await loadShaders<typeof Layers>(page, 'packages/2d/tests/lib/layers.ts')
      expect(await module.evaluate(({ layers }, backend) => layers(backend), api)).toEqual({
        api,
        failures: { orthographic: 0, perspective: 0 },
      })
    })
  })

import { toneReference } from '../../../../core/tests/features/render/shader-reference.ts'
import type * as Filters from '../../lib/filters.ts'
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' A-25 grades 2D bytes without a tone curve and keeps three LCD histories separate', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openShaderPage(page)
    if (api === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const module = await loadShaders<typeof Filters>(page, 'packages/2d/tests/lib/filters.ts')
    const result = await module.evaluate((value) => value.filters())
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.unchanged).toBe(true)
    expect(result.neutral).toEqual(result.original)
    expect(result.clean).toEqual(result.original)
    expect(result.sizes).toEqual({ grid: { width: 96, height: 32 }, display: [192, 64] })
    const film = [1, 0, -0.3, 0, 0, 0, 0, 0.1, 0, 0, -0.35, 0, 1, 1, 0.25, 0, -1, 0, 0, 0]
    const expected = result.original.flatMap((_, index) => {
      if (index % 4) return []
      const rgb = result.original.slice(index, index + 3).map((value) => value / 255)
      return [
        ...toneReference(film, rgb, (((index / 4) % 96) + 0.5) / 96, (Math.floor(index / 384) + 0.5) / 32).map(
          (value) => value * 255,
        ),
        255,
      ]
    })
    expect(Math.max(...expected.map((value, index) => Math.abs(value - result.graded[index]!)))).toBeLessThanOrEqual(1)
    expect(result.first).toEqual([
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
    ])
    expect(result.history).toEqual([
      [128, 0, 0],
      [0, 128, 0],
      [0, 0, 128],
    ])
    expect(result.zoom).toEqual(Array.from({ length: 3 }, () => [0, 255, 0]))
    expect(result.marks).toEqual(Array.from({ length: 3 }, () => [255, 255, 255]))
  })

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' shared quads match the reference pixels, order and atlas draw count', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openShaderPage(page)
    if (api === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const module = await loadShaders<typeof Quads>(page, 'packages/2d/tests/lib/quad-checks.ts')
    const result = await module.evaluate(({ quadChecks }) => quadChecks())
    expect(errors).toEqual([])
    expect(result).toEqual({
      api,
      frames: [
        [255, 0, 0],
        [255, 0, 0],
        [255, 255, 255],
        [255, 0, 0],
      ],
      errors: { corner: 0, flipX: 0, flipY: 0, colour: 0, density: 0, nearest: 0, anchor: 0 },
      filters: [
        [159, 96, 0],
        [255, 0, 0],
      ],
      edge: [
        [0, 0, 0],
        [255, 255, 255],
      ],
      order: [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
      ],
      draws: 1,
      mixed: [
        [255, 0, 0],
        [0, 128, 0],
        [0, 0, 255],
      ],
      shaders: [
        [255, 192, 128],
        [0, 255, 255],
      ],
    })
  })

test('A-25g the stage draws prefab clips, shapes and labels and keeps selection out of capture', async ({ page }) => {
  await openShaderPage(page)
  const studio = await loadShaders<typeof import('../../lib/planes.ts')>(page, 'packages/2d/tests/lib/planes.ts')
  const red = [255, 0, 0]
  expect(await studio.evaluate((check) => check.studio())).toEqual({
    ticks: [red, red, [0, 0, 255], red],
    clean: true,
    outlined: true,
    label: true,
    base: [0, 255, 0],
    small: [red, [16, 24, 32]],
  })
})

test('clip markers and property tracks keep their ticks at 30, 60 and 144 draws per second', async ({ page }) => {
  await openShaderPage(page)
  await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  const checks = await loadShaders<typeof Quads>(page, 'packages/2d/tests/lib/quad-checks.ts')
  expect(await checks.evaluate(({ markerTicks }) => markerTicks())).toEqual(
    [6, 12, 29].map((draws) => ({ draws, positions: [0, 1, 4, 0, 1, 4, 0, 1, 4, 0, 1, 4], ticks: [0, 3, 6, 9] })),
  )
})
