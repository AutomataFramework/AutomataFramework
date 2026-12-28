import { outsideCloud } from '../../../../../tests/lib/outside-cloud.ts'
import { test, expect } from '@playwright/test'
import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { loadShaders, openShaderPage } from '../../../../../scripts/shaders/page.ts'
import { levelBytes } from './level-fixture.ts'
import type * as Outside from '../figure-draw/page.ts'
import type * as Fixture from './levels-page.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
test.setTimeout(240000)
for (const backend of ['webgpu', 'webgl2']) {
  test(`filtered splat levels through a four-second pullback on ${backend}`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openShaderPage(page)
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const fixture = await loadShaders<typeof Fixture>(page, 'packages/3d/tests/features/splat-surface/levels-page.ts')
    expect(await fixture.evaluate((module) => module.levelBytes())).toEqual(levelBytes())
    const result = await fixture.evaluate((module) => module.pullBack())
    await info.attach('pullback', { body: JSON.stringify(result), contentType: 'application/json' })
    expect(errors).toEqual([])
    expect(result.backend).toBe(backend)
    expect(result.counts).toHaveLength(241)
    expect(result.counts[0]).toEqual([256])
    expect(result.counts.at(-1)).toEqual([16])
    for (const pair of ['256,64', '64,16'])
      expect(result.counts.filter((counts) => counts.join() === pair)).toHaveLength(8)
    expect(result.inspection).toEqual([256])
    expect(result.holes).toBe(0)
    expect(result.bytes).toHaveLength(1)
    expect(result.worst).toBeLessThan(0.04)
    for (const [frame, sample] of result.glass.entries()) {
      const share = Math.min(1, frame / 7)
      // Two overlapping sources leave as their single filtered replacement arrives.
      const red = 255 * (1 - (1 - 0.2 * (1 - share)) ** 2 * (1 - 0.4 * share))
      expect(Math.abs(sample.red - red)).toBeLessThan(4)
      expect(sample).toMatchObject({
        owner: 0,
        delta: 0,
        splatSorts: Number(frame === 0),
        splatOrderBytes: frame === 0 ? 12 : frame === 8 ? 4 : 0,
      })
    }
  })
}

for (const backend of ['webgpu', 'webgl2']) {
  test(`external cloud, region mask and posed morph on ${backend}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openShaderPage(page)
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const fixture = await loadShaders<typeof Outside>(page, 'packages/3d/tests/features/figure-draw/page.ts')
    const bytes = outsideCloud()
    const result = await fixture.evaluate((module, data) => module.outside(data), [...bytes])
    const { start, end, hidden, small, replay, folded, unfolded } = result
    expect(result.backend).toBe(backend)
    expect(errors).toEqual([])
    expect(start.cloud).toBeGreaterThan(0)
    expect(end.cloud).toBeGreaterThan(0)
    expect(start.mesh).toBeGreaterThan(0)
    expect(end.mesh).toBeGreaterThan(start.mesh + 30)
    expect(hidden.cloud).toBe(-1)
    expect(hidden.mesh).toBeGreaterThan(0)
    expect(hidden.mesh).toBeLessThan(end.mesh - 30)
    expect(small.cloud).toBeGreaterThan(0)
    expect(small.cloud).toBeLessThan(end.cloud)
    expect(replay).toEqual(end)
    expect(folded.mesh).toBeLessThan(end.mesh - 10)
    expect(unfolded).toEqual(end)
  })
}
