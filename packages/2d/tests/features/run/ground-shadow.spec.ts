import { writeFileSync } from 'node:fs'
import { fillScreen } from '../../lib/room-screen.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Proof from '../../lib/ground-depth.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-4 a slot keeps the stronger shadow in either draw order on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-depth.ts', import.meta.url))
    const result = await run<typeof Proof, 'overlap'>(page, 'overlap', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    const row = [0, 0, 0, 51, 0, 0, 0, 89, 0, 0, 0, 89]
    expect(result.rows).toEqual([row, row])
  })
}

type Stage = typeof import('../../lib/ground-stage.ts')
for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-4 two windings, cutouts, slot cap and floor shading on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const result = await run<Stage, 'shadows'>(page, 'shadows', api)
    expect(errors).toEqual([])
    const white = [255, 255, 255, 255]
    expect(result.light).toEqual([white, [166, 166, 166, 255], white])
    expect(result.reverse).toEqual(result.light)
    expect(result.dark[0]).toEqual(result.dark[2])
    for (let channel = 0; channel < 3; channel++) {
      expect(result.dark[2]![channel]).toBeGreaterThanOrEqual(25)
      expect(result.dark[1]![channel]).toBeLessThan(result.dark[2]![channel]!)
      expect(result.dark[1]![channel]).toBeGreaterThanOrEqual(16)
    }
    expect(result.count).toBe(4)
    expect(result.slots).toEqual([166, 166, 166, 166, 255])
    expect(result.lowered).toEqual([{ setting: '0', reason: 'ground shadow slots' }])
  })
  test('RL-4 a flat editor pane picks through a ground shadow on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const result = await run<Stage, 'editorPicks'>(page, 'editorPicks', api)
    expect(errors).toEqual([])
    expect(result.shade).toEqual([166, 166, 166, 255])
    expect(result.floor).toBe('17')
    expect(result.empty).toBeUndefined()
  })
  test('RL-4 scene and hand floors precede a flipped sprite or grouped picture on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const result = await run<Stage, 'orderPictures'>(page, 'orderPictures', api)
    expect(errors).toEqual([])
    expect(result.floorHit).toBe('tile')
    expect(result.emptyHit).toBeUndefined()
    expect(result.scene).toEqual([255, 255, 166, 166, 255, 255])
    expect(result.hand).toEqual(result.scene)
    expect(result.group).toEqual([255, 166, 166, 255, 166, 166])
    expect(result.count).toBe(1)
  })
  test('RL-4 the radius, cone and a pillar stop the silhouette on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const result = await run<Stage, 'lamps'>(page, 'lamps', api)
    expect(errors).toEqual([])
    expect(result.radius).toEqual([166, 255])
    expect(result.cone[0]).toBe(255)
    expect(result.cone[1]).toBeLessThan(255)
    expect(result.side[0]).toBeLessThan(255)
    expect(result.side[1]).toBe(255)
    expect(result.beyond).toEqual([166, 255])
    expect(result.blocked).toEqual([255, 255])
  })
  test('RL-4 flicker keeps the silhouette and blob until the switch tick on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const samples = await run<Stage, 'switchOff'>(page, 'switchOff', api)
    expect(errors).toEqual([])
    expect(samples.slice(0, 12)).toEqual(Array.from({ length: 12 }, () => [166, 166]))
    expect(samples[12]).toEqual([255, 255])
  })
}

for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    'RL-4 fills the yard at dusk and turns the lantern through eight positions on ' + api,
    async ({ page }, info) => {
      const errors = await openRenderPage(page, new URL('../../../../../examples/yard/main.ts', import.meta.url))
      const result = await run<typeof import('../../../../../examples/yard/main.ts'), 'yard'>(page, 'yard', api)
      expect(result).toMatchObject({ backend: api, report: { groundShadows: 4, lights: 2 } })
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [820, 1180],
        [1180, 820],
        [1280, 720],
        [640, 360],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- resize the same yard
        const image = await fillScreen(page, width, height, true)
        writeFileSync(info.outputPath('yard-' + width + 'x' + height + '.png'), image)
      }
      const canvas = page.locator('canvas')
      const original = await canvas.screenshot({ scale: 'css' })
      const views = new Set<string>()
      for (let index = 0; index < 8; index++) {
        // oxlint-disable-next-line no-await-in-loop -- inspect each position before moving on
        await (index ? canvas.press('Enter') : canvas.click())
        // oxlint-disable-next-line no-await-in-loop
        await canvas.blur()
        // oxlint-disable-next-line no-await-in-loop
        const image = await canvas.screenshot({ scale: 'css' })
        views.add(image.toString('base64'))
        if (index === 7) expect(image.equals(original)).toBe(true)
      }
      expect(views.size).toBe(8)
      expect(errors).toEqual([])
    },
  )
  test('RL-4 a moving light gives stable shadow pixels over 600 frames on ' + api, async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('../../lib/ground-stage.ts', import.meta.url))
    const result = await run<Stage, 'moving'>(page, 'moving', api)
    console.log(api, JSON.stringify(result))
    expect(errors).toEqual([])
    expect(result.samples[1]).toEqual(result.samples[0])
    expect(result.changed).toBe(0)
    expect(result.still).toBe(449)
    expect(result.moved).toBeGreaterThan(0)
  })
}
