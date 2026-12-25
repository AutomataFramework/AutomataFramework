import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import type { grades } from './grade-browser.ts'
import { openRenderPage, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from '../features/shaders/modern-page.ts'
import { screenReference } from '../features/shaders/modern-screen.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
test.use({
  browserName: 'chromium',
  launchOptions: chromium3DLaunchOptions(),
})
test('RST-115 Modern shader pixels preserve detail, move history and scatter bright light', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('../features/shaders/modern-page.ts', import.meta.url))
  const { results } = await run<typeof Checks, 'screens'>(page, 'screens', 'webgpu')
  expect(errors).toEqual([])
  for (const [pass, expected] of Object.entries(screenReference())) {
    const actual = results[pass as keyof typeof results]
    expect(actual).toHaveLength(expected.length)
    expect(Math.max(...expected.map((channel, index) => Math.abs(actual[index]! - channel))), pass).toBeLessThanOrEqual(
      1,
    )
  }
})

for (const backend of ['webgl2', 'webgpu'])
  for (const lighting of ['physical', 'retro'])
    test('RST-114 neutral and individual ' + lighting + ' grade controls on ' + backend, async ({ page }) => {
      const code = await bundle(join(import.meta.dirname, 'grade-browser.ts'))
      await page.route('http://localhost/grades', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<main></main>' }),
      )
      await page.route('http://localhost/grade.js', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: code }),
      )
      await page.goto('http://localhost/grades')
      const controls = {
        exposure: 1,
        brilliance: 1,
        contrast: 1,
        highlights: 1,
        shadows: 1,
        whites: 1,
        blacks: 1,
        temperature: 1,
        tint: 1,
        vibrance: 1,
        saturation: 1,
        lift: 0.1,
        gamma: 2,
        gain: 2,
        vignette: 1,
        grain: 1,
        sharpness: 1,
      }
      const physical = lighting === 'physical'
      const [neutral, ...frames] = await page.evaluate(
        async (options) => {
          const path = './grade.js'
          const module: { grades: typeof grades } = await import(path)
          return module.grades(options.gpu, options.physical, [
            {},
            ...Object.entries(options.controls).map(([name, value]) => ({ [name]: value })),
          ])
        },
        { physical, gpu: backend === 'webgpu', controls },
      )
      const expected = neutral!.map((_, i) => {
        const raw = (Math.floor(i / 4) === 40 ? [40, 28, 20, 255] : [25, 18, 12, 255])[i % 4]!
        const x = raw / 255
        return physical && i % 4 !== 3 ? 255 * Math.sqrt((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) : raw
      })
      expect(Math.max(...neutral!.map((value, i) => Math.abs(value - expected[i]!)))).toBeLessThanOrEqual(1)
      for (const [i, name] of Object.keys(controls).entries()) {
        const delta = frames[i]!.map((value, index) => value - neutral![index]!)
        const channel = (offset: number) =>
          delta.filter((_, index) => index % 4 === offset).reduce((sum, value) => sum + value, 0)
        const light = channel(0) + channel(1) + channel(2)
        if (name === 'temperature' || name === 'saturation' || name === 'vibrance')
          expect(channel(0) - channel(2), name).toBeGreaterThan(0)
        else if (name === 'tint') expect(channel(1)).toBeLessThan(0)
        else if (name === 'grain') expect(new Set(delta).size).toBeGreaterThan(3)
        else if (name === 'sharpness') expect(delta[160]).toBeGreaterThan(0)
        else expect(Math.sign(light), name).toBe(['contrast', 'vignette'].includes(name) ? -1 : 1)
      }
    })
