import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openRenderPage, run, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { createHash } from 'node:crypto'
import { cloudNoise } from '../../src/clouds/noise.ts'
import type * as Checks from './clouds.ts'
const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1.snap', 'utf8'))
const { frames } = JSON.parse(readFileSync('tests/characterization/frames-m4b-1.snap', 'utf8'))
test.use({ launchOptions: renderLaunchOptions() })
test('webgpu clouds keep the gradient sun on the same side in all three modes', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./clouds.ts', import.meta.url))
  const pictures = await run<typeof Checks, 'gradientSun'>(page, 'gradientSun', 'webgpu')
  expect(errors).toEqual([])
  expect(pictures.map(({ mode }) => mode)).toEqual(['off', 'layer', 'volume'])
  for (const { mode, right, left } of pictures) expect(right, mode).toBeGreaterThan(left + 50)
  expect(pictures[2]!.zenithDeviation).toBeLessThan(3.5)
})

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' clouds shade sunlight and reproject over resize', async ({ page, browserName }) => {
    const errors = await openRenderPage(page, new URL('./clouds.ts', import.meta.url))
    const result = await run<typeof Checks, 'capture'>(page, 'capture', api)
    const { off, layer, high, ultra, gradient, plane } = result
    expect(result.noise).toBe(createHash('sha256').update(cloudNoise()).digest('hex'))
    expect(layer.passesDrawn).toBe(off.passesDrawn)
    expect(plane.passesDrawn).toBe(gradient.passesDrawn)
    expect(layer.sky).not.toBe(off.sky)
    expect(plane.sky).not.toBe(gradient.sky)
    for (const picture of [layer, plane, high, ultra, result.vintage])
      expect(picture.shadow).toBeLessThan(picture.floor)
    if (api === 'webgpu') {
      expect(high.mode).toBe('volume')
      expect(high.passesDrawn).toBe(layer.passesDrawn + 1)
      expect(high.sky).not.toBe(layer.sky)
      expect(ultra.sky).not.toBe(high.sky)
      for (const { width, height, quarter } of high.sizes)
        expect(quarter).toEqual([Math.round(width / 4), Math.round(height / 4)])
    } else {
      for (const picture of [high, ultra]) {
        expect(picture.mode).toBe('layer')
        expect(picture.hash).toBe(layer.hash)
      }
    }
    expect(high.sizes[0]!.memory.listeners).toBeGreaterThan(0)
    expect(high.sizes.slice(3)).toEqual(high.sizes.slice(0, 3))
    expect(result.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | clouds ')))
    if (browserName === 'chromium') {
      expect(off.hash).toBe(frames[api + '-day'].presented)
      for (const key of ['layer', 'high', 'ultra', 'plane'] as const)
        expect(result[key].hash).toBe(frames[api + '-clouds-' + key].presented)
    }
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
  })
