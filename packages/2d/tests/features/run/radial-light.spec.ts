import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Scenes from '../../lib/radial-scenes.ts'
import type * as Stage from '../../lib/radial-stage.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-2a lights only a fully covered lit plane on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'receivers'>(page, 'receivers', api)
    expect(errors).toEqual([])
    expect(result).toEqual({
      empty: 0,
      after: 0,
      reports: Array.from({ length: 3 }, () => ({ difference: 0, lights: 0, settings: ['receiver'] })),
      tiled: 0,
    })
  })

  test('RL-2a matches the reference, eight directions and two zooms on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'reference'>(page, 'reference', api)
    const grid = await run<typeof Scenes, 'grid'>(page, 'grid', api)
    expect(grid.lowered).toEqual([{ setting: 'torch', reason: 'shadowMapWidth' }])
    expect(grid.outside).toBe(67)
    expect(grid.band).toEqual([191, 255, 191, 191])
    const pairs = await run<typeof Scenes, 'compass'>(page, 'compass', api)
    const blend = await run<typeof Scenes, 'blended'>(page, 'blended', api)
    expect(errors).toEqual([])
    expect(result.report).toMatchObject({ lights: 5, shadowLights: 2, lowered: [] })
    expect(result.maximum, result.worst).toBeLessThanOrEqual(1)
    expect(pairs).toEqual(Array.from({ length: 16 }, () => [0, 0, 255]))
    expect(blend).toMatchObject({ centre: 255, near: 255 })
    expect(blend.blend).toBeGreaterThan(0)
    expect(blend.difference).toBeGreaterThan(0)
  })

  test('RL-2a ignores the torch wall, handles a bow-tie and releases the map on ' + api, async ({ page }) => {
    await page.addInitScript(() => Object.assign(globalThis, { process: { env: { NODE_ENV: 'development' } } }))
    const warnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text())
    })
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'oddShapes'>(page, 'oddShapes', api)
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      inside: [255, 255, 0],
      near: [255, 255, 0],
      blocked: [0, 0, 0],
      top: [255, 0, 0],
      bow: [0, 0, 0],
      difference: 0,
    })
    expect(warnings.filter((text) => text.includes('Ignoring occluder'))).toHaveLength(1)
    expect(warnings.filter((text) => text.includes('Ignoring litInside'))).toHaveLength(1)
    expect(result.medium.buffers).toBe(147456)
    expect(result.low.buffers).toBe(36864)
    expect(result.restored).toEqual(result.medium)
    expect(result.shutdown.buffers).toBe(0)
    expect(result.shutdown.textures).toBe(4 + 96 * 96 * 4)
  })

  test('RL-2a torch-lit cellar at five review sizes on ' + api, async ({ page }, info) => {
    const errors = await openRenderPage(page, new URL('../../lib/torch-cellar.ts', import.meta.url))
    const result = await run<typeof import('../../lib/torch-cellar.ts'), 'cellarFrame'>(page, 'cellarFrame', api)
    expect(errors).toEqual([])
    expect(result.report).toMatchObject({ lights: 2, shadowLights: 1 })
    expect(result.report.segments).toBeGreaterThan(0)
    expect(result.centre).toBe(255)
    expect(result.shadow!).toBeLessThan(result.floor!)
    for (const [width, height] of [
      [640, 360],
      [375, 667],
      [667, 375],
      [768, 1024],
      [1024, 768],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- resize the same frame before each capture
      await page.setViewportSize({ width, height })
      const name = 'rl-2a-torch-lit-cellar-' + width + 'x' + height + '-' + api + '.png'
      // oxlint-disable-next-line no-await-in-loop
      await page.screenshot({ path: info.outputPath(name), scale: 'css' })
      // oxlint-disable-next-line no-await-in-loop
      await info.attach(name, { path: info.outputPath(name), contentType: 'image/png' })
    }
  })

  test('RL-2a moves a torch past a pillar for 600 frames on ' + api, async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('../../lib/radial-stage.ts', import.meta.url))
    const result = await run<typeof Stage, 'motion'>(page, 'motion', api)
    console.log(api, JSON.stringify(result))
    expect(errors).toEqual([])
    expect(result.samples[1]).toEqual(result.samples[0])
    expect(result.unchanged).toBe(449)
    expect(result.changedBytes).toBe(0)
    for (const [index, radius] of [32, 64, 128].entries()) {
      expect(result.moved[index]).toBeGreaterThan(0)
      expect(result.maximum[index]).toBeLessThanOrEqual(Math.ceil((radius - 16) / 16) + 1)
    }
  })
}
