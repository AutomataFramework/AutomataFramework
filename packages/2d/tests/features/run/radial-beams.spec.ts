import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { fillScreen, safeRoom } from '../../lib/room-screen.ts'
import type * as Beams from '../../lib/radial-beams.ts'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { writeFileSync } from 'node:fs'

async function nodeHashes() {
  const entry = new URL('../../lib/radial-recording.ts', import.meta.url)
  const source = await bundle(fileURLToPath(entry))
  const recording: typeof import('../../lib/radial-recording.ts') = await import(
    'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
  )
  return recording.hashes()
}

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const file = new URL('../../lib/radial-beams.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-3 turns a hard beam with its parent and fades a graded cone on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, file)
    const result = await run<typeof Beams, 'cones'>(page, 'cones', api)
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      directions: [
        [255, 0, 0, 0],
        [0, 255, 0, 0],
        [0, 0, 255, 0],
        [0, 0, 0, 255],
      ],
      rotated: [0, 255, 0, 0],
      blended: 0,
      step: true,
      smoothstep: false,
      centre: 255,
    })
    const t = Math.SQRT2 - 1
    expect(Math.abs(result.gradient - 255 * 0.75 * t * t * (3 - 2 * t))).toBeLessThanOrEqual(1)
  })
  test('RL-3 widens penumbrae across faces and falls back to crisp shadows on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, file)
    const result = await run<typeof Beams, 'edges'>(page, 'edges', api)
    console.log(api, JSON.stringify(result))
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      seam: Array(15).fill(0),
      clear: 255,
      low: [],
      crisp: [],
      lowered: [
        { setting: 'torch', reason: 'softSamples' },
        { setting: 'torch', reason: 'shadowMapWidth' },
      ],
    })
    expect(result.crossing).toEqual(Array(5).fill(128))
    expect(result.inside).toBe(255)
    expect(result.levels).toEqual([255, 191, 128, 64, 0])
    expect(result.bands).toEqual([255, 128, 0])
    for (const [index, width] of result.widths.entries()) {
      const radius = [40, 48, 56, 72][index]!
      expect(Math.abs(width - Math.min(16, (16 * (radius - 32)) / 32))).toBeLessThanOrEqual(1)
      expect(width).toBeLessThanOrEqual(16)
    }
  })
  test('RL-3 replays a light sequence and respects flashing preferences on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, file)
    const record = () => run<typeof Beams, 'film'>(page, 'film', api)
    const first = await record()
    const second = await record()
    expect(errors).toEqual([])
    expect(first.steady).toEqual([128, 128])
    expect(first.normal).toBeGreaterThan(150)
    expect(Math.abs(first.half - (first.normal + 128) / 2)).toBeLessThanOrEqual(1)
    expect(first.lowered).toEqual([
      ['rival-7', 'lamp'],
      ['rival-7', 'lamp'],
    ])
    expect(first.reduced).toEqual([85, 43, 0, 43, 85])
    expect(first.frames).toEqual(second.frames)
    expect(first.frames.slice(0, 5).map((frame) => frame[0])).toContain(0)
    expect(first.frames.at(-1)![1]).toBe(0)
    expect(first.hashes).toEqual(await nodeHashes())
  })
  test('RL-3 compares the flashlight corridor at six review sizes on ' + api, async ({ page, browser }, info) => {
    const entry = new URL('../../../../../examples/corridor/main.ts', import.meta.url)
    const output = process.env.AUTOMATA_CORRIDOR_CAPTURES
    function path(name: string) {
      const filename = 'corridor-' + api + '-' + name + '.png'
      return output ? output + '/' + filename : info.outputPath(filename)
    }
    async function open(view: typeof page) {
      const errors = await openRenderPage(view, entry)
      const result = await run<typeof import('../../../../../examples/corridor/main.ts'), 'corridor'>(
        view,
        'corridor',
        api,
      )
      expect(result).toMatchObject({
        backend: api,
        report: {
          quality: 'medium',
          lights: 3,
          shadowLights: 2,
          lowered: [
            { setting: 'flashlight', reason: 'shadowMapWidth' },
            { setting: 'lamp', reason: 'shadowMapWidth' },
          ],
        },
      })
      expect(errors).toEqual([])
    }
    await open(page)
    const canvas = page.locator('canvas')
    for (const [width, height] of [
      [640, 360],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1024, 768],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- inspect one canvas through orientation changes
      const image = await fillScreen(page, width, height)
      writeFileSync(path(width + 'x' + height), image)
    }
    await page.setViewportSize({ width: 640, height: 360 })
    await expect(canvas).toHaveCSS('width', '640px')
    const original = await canvas.screenshot({ scale: 'css' })
    await safeRoom(page, original)
    const {
      crops,
      missed: columns,
      clipped,
      shadows,
    } = await page.evaluate(async (source) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + source
      await image.decode()
      const crop = (x: number, y: number) => {
        const result = document.createElement('canvas')
        result.width = 64 * 8
        result.height = 32 * 8
        const draw = result.getContext('2d')!
        draw.imageSmoothingEnabled = false
        draw.drawImage(image, x, y, 64, 32, 0, 0, result.width, result.height)
        return result.toDataURL().split(',')[1]!
      }
      const frame = document.createElement('canvas')
      frame.width = image.width
      frame.height = image.height
      const context = frame.getContext('2d')!
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, 640, 360).data
      const lit = (x: number, y: number) => pixels[4 * (640 * y + x) + 2]! > 36
      // The upper edge leaves the flashlight at 4° minus half its 32° opening.
      const missed = []
      for (let x = 91; x <= 280; x++) {
        const y = Math.ceil(103 - (x - 90) * Math.tan(Math.PI / 15))
        if (!lit(x, y) || lit(x, y - 1)) missed.push(x)
      }
      const count = (from: number, to: number, channel: number) => {
        let total = 0
        for (let i = from * 640; i < to * 640; i++) if (pixels[4 * i + channel] === 255) total++
        return total
      }
      const shadow = (x: number, top: number, bottom: number) =>
        [top - 1, top, bottom - 1, bottom].map((y) => lit(x, y))
      return {
        crops: { cone: crop(169, 64), penumbra: crop(183, 267) },
        missed,
        clipped: [count(0, 168, 2), count(222, 344, 0)],
        shadows: [shadow(340, 82, 113), shadow(481, 131, 158)],
      }
    }, original.toString('base64'))
    expect(columns).toEqual([])
    expect(clipped[0]).toBe(0)
    expect(clipped[1]).toBeLessThan(50)
    expect(shadows).toEqual([
      [true, false, false, true],
      [true, false, false, true],
    ])
    for (const [name, data] of Object.entries(crops)) writeFileSync(path(name + '-8x'), Buffer.from(data, 'base64'))
    await canvas.click()
    expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(false)
    await canvas.press('Enter')
    await canvas.blur()
    expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(true)
    const dense = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })
    try {
      await open(dense)
      await expect(dense.locator('canvas')).toHaveCSS('width', '390px')
      await dense.screenshot({ path: path('390x844@3x'), scale: 'device' })
    } finally {
      await dense.close()
    }
  })
}
