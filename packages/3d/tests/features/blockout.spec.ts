import { renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { adapter } from '../lib/adapter.ts'
import { test, expect } from '@playwright/test'
import { open } from './page.ts'
import { join } from 'node:path'
test.use({
  launchOptions: renderLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu'] as const) {
  test('3D-9 and 3D-10 blockout on ' + backend, async ({ page, browser }, info) => {
    await open(page, backend)
    expect(await page.evaluate(async () => (await window.blockout.start()).rendererName3D())).toBe(backend)
    const renderer = backend === 'webgl2' ? await adapter(browser) : ''
    expect(await page.evaluate((name) => window.blockout.check(name), renderer)).toEqual({
      owner: 0,
      depth: 0,
      colour: 0,
    })
    if (process.env.SHOTS)
      await page
        .locator('canvas')
        .screenshot({ path: join(process.env.SHOTS, info.project.name + '-' + backend + '.png') })
    const result = await page.evaluate(() => window.blockout.roundTrip())
    expect(result.owner).toEqual([1, 255, 256, 3444, 65535, 0])
    const colour = Array.from({ length: 24 }, (_, index) => index * 11)
    expect(result.colour).toEqual(colour)
    expect(result.pixels).toEqual(
      colour.map((channel, index) =>
        index % 4 === 3 ? 255 : Math.floor((channel * colour[index - (index % 4) + 3]! + 127) / 255),
      ),
    )
    for (const [index, value] of [0, 0.1, 0.25, 0.5, 0.9, 1].entries())
      expect(result.depth[index]).toBeCloseTo(value, 6)
  })
}
