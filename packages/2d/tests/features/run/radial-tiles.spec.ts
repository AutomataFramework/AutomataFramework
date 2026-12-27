import { expect, test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { fillScreen, safeRoom } from '../../lib/room-screen.ts'
import type * as Room from '../../../../../examples/dungeon/main.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

const sizes = [
  [640, 360],
  [390, 844],
  [844, 390],
  [820, 1180],
  [1180, 820],
  [1280, 720],
] as const
for (const api of ['webgpu', 'webgl2'] as const) {
  test(
    'RL-6 lights one tiled dungeon room through the platform and above both ramps on ' + api,
    async ({ page, browser }, info) => {
      const errors = await openRenderPage(page, new URL('../../../../../examples/dungeon/main.ts', import.meta.url))
      const { backend, report } = await run<typeof Room, 'dungeon'>(page, 'dungeon', api)
      expect(backend).toBe(api)
      expect(report.shadowLights).toBe(1)
      expect(report.segments).toBeGreaterThan(0)
      expect(report.segments).toBeLessThanOrEqual(64)
      const output = process.env.AUTOMATA_DUNGEON_CAPTURES
      for (const [width, height] of sizes) {
        // oxlint-disable-next-line no-await-in-loop -- resize the same stage through both orientations
        const image = await fillScreen(page, width, height)
        const name = 'dungeon-' + api + '-' + width + 'x' + height + '.png'
        writeFileSync(output ? output + '/' + name : info.outputPath(name), image)
      }
      const original = await fillScreen(page, 640, 360)
      await safeRoom(page, original)
      const light = await page.evaluate(async (source) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + source
        await image.decode()
        const frame = document.createElement('canvas')
        frame.width = 640
        frame.height = 360
        const brush = frame.getContext('2d')!
        brush.drawImage(image, 0, 0)
        const pixels = brush.getImageData(0, 0, 640, 360).data
        const red = (x: number, y: number) => pixels[4 * (640 * y + x)]!
        const adjacent = []
        for (let y = 48; y < 304; y++) for (let x = 385; x < 460; x++) if (red(x, y) > 32) adjacent.push([x, y])
        return {
          adjacent,
          lit: [
            [181, 117],
            [187, 192],
            [123, 278],
            [243, 278],
          ].map(([x, y]) => red(x!, y!)),
          dark: [
            [47, 103],
            [115, 283],
            [252, 284],
          ].map(([x, y]) => red(x!, y!)),
        }
      }, original.toString('base64'))
      expect(light.adjacent).toHaveLength(0)
      for (const red of light.lit) expect(red).toBeGreaterThan(45)
      for (const red of light.dark) expect(red).toBeLessThan(32)
      const canvas = page.locator('canvas')
      await canvas.click()
      expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(false)
      await canvas.press('Enter')
      await canvas.blur()
      expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(true)
      expect(errors).toEqual([])
      console.log(browser.version(), api, report.segments)
    },
  )
}
