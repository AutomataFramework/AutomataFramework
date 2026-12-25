import { test, expect } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { sphereError } from './reference.ts'
import type * as Clusters from './clusters.ts'
import type * as Sphere from './sphere.ts'
test.use({ launchOptions: renderLaunchOptions() })
test('A-24 compares the light-clusters candidate with the framework on WebGPU', async ({ page }) => {
  test.setTimeout(120000)
  const errors = await openRenderPage(page, new URL('./clusters.ts', import.meta.url))
  const result = await run<typeof Clusters, 'compareClusters'>(page, 'compareClusters', 'webgpu')
  test.info().annotations.push({ type: 'Clusters', description: JSON.stringify(result) })
  expect(errors).toEqual([])
  expect(result.api).toBe('webgpu')
  expect(result.first).toMatchObject({ node: 'light-clusters', skipped: false, passes: 2 })
  expect(result.trace).toMatchObject({ node: 'light-clusters', skipped: false, passes: 1 })
  expect(result.count).toBe(32)
  expect(result.masks).toBeGreaterThan(4)
  expect(result.range).toBeGreaterThan(50)
  expect(result.maximum).toBeLessThanOrEqual(1)
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' A-24 lit sphere, studio shader and mapped fallback', async ({ page, browser }) => {
    test.setTimeout(120000)
    const warnings: string[] = []
    page.on('console', (line) => {
      if (line.type() === 'warning' && line.args().length && line.text().includes('studio/')) warnings.push(line.text())
    })
    const errors = await openRenderPage(page, new URL('./sphere.ts', import.meta.url))
    const result = await run<typeof Sphere, 'sphere'>(page, 'sphere', api)
    expect(result.api).toBe(api)
    expect(errors).toEqual([])
    let gpu = result.gpu
    if (api === 'webgl2') {
      const diagnostics = await browser.newBrowserCDPSession()
      try {
        const info = await diagnostics.send('SystemInfo.getInfo')
        gpu = String(info.gpu.auxAttributes?.glRenderer ?? gpu)
      } finally {
        await diagnostics.detach()
      }
    }
    const { vintage, modern, custom, standard, fallback, again, rejected } = result
    for (const surface of [vintage, modern]) {
      const proof = sphereError(surface.pixels, surface === modern)
      test.info().annotations.push({
        type: 'Sphere',
        description: JSON.stringify({ gpu, physical: surface === modern, ...proof }),
      })
      expect(proof.count).toBe(1804)
      expect.soft(proof.maximum).toBeLessThanOrEqual(1)
    }
    expect(custom.pixels.slice(4704, 4708)).toEqual([41, 82, 122, 255])
    expect(result.retro.pixels).not.toEqual(vintage.pixels)
    expect(result.recovered.pixels).toEqual(result.retro.pixels)
    expect(result.recovered.error).toBe(fallback.error)
    expect(fallback.error).toContain(api)
    expect(fallback.error).toContain('studio/broken')
    expect(rejected.error).toContain('studio/throw')
    expect(rejected.error).toContain(api)
    expect(rejected.error).toContain('no ink')
    expect(rejected.pixels).toEqual(standard.pixels)
    expect(warnings).toEqual([fallback.error!, rejected.error!])
    expect(again.error).toBe(fallback.error)
    expect(standard.pixels).not.toEqual(modern.pixels)
    expect(fallback.pixels).toEqual(standard.pixels)
    expect(again.pixels).toEqual(standard.pixels)
  })
