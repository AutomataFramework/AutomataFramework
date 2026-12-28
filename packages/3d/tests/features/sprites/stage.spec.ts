import { createHash } from 'node:crypto'
import { oklab } from '@automataframework/core'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from '../../../../../tests/looks/lit-stage.ts'

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25c the stage takes light, haze, shadows and palette colours on ' + api, async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('../../../../../tests/looks/lit-stage.ts', import.meta.url))
    const result = await run<typeof Fixture, 'stage'>(page, 'stage', api)
    expect(errors.slice(0, 4)).toEqual([])
    expect(result.api).toBe(api)
    expect(result.vintageRestart).toEqual(result.flat)
    expect(result.modernRestart).toEqual(result.physical)
    // Only the adjacent red and green stripes share both plane and order.
    expect(result.blended).toEqual({
      draws: 4,
      pixels: [
        [136, 102, 85],
        [136, 0, 0],
        [0, 102, 0],
        [0, 0, 85],
        [136, 102, 85],
      ],
    })
    expect(result.shadowCulling).toEqual(['none', 'none', 'back'])
    const [blocked, invisible, outside, front, moved, shifted] = result.occluder
    const shade = haze(2, [0.62, 0.62, 0.62])
    for (const pixel of [blocked, result.both, front, shifted]) close(pixel!, shade)
    for (const pixel of [invisible, outside, moved]) close(pixel!, wall(false, 0))
    const [edge, middle, near, raw] = result.fog
    expect(edge).toEqual(middle!)
    expect(raw).toEqual([136, 102, 85])
    close(middle!, haze(4))
    close(near!, haze(2))
    close(result.flat, wall(false))
    close(result.bent, wall(true))
    expect(result.explicit).toEqual(result.bent)
    close(result.skipped, wall(false, 0))
    const [dark, clear, screen, bloom, hole] = result.shadow
    close(dark!, haze(2, [0.62, 0.62, 0.62]))
    close(clear!, wall(false, 0))
    close(hole!, wall(false, 0))
    close(screen!, [231, 92, 33])
    expect(bloom![0]).toBeGreaterThan(screen![0]!)
    expect(result.lowered).toEqual([])
    expect(result.restored).toEqual([])
    expect(result.physical).not.toEqual(result.unlit)
    expect(result.physical[0]).toBeGreaterThan(result.distant[0]!)
    expect(createHash('sha256').update(JSON.stringify(result.palette)).digest('hex')).toBe(
      'feb5efeadb4b96a9bda296c91bd7e26a1f2f63d605b2e0f211a050f4a326f2f8',
    )
    expect(result.sameBytes).toBe(true)
    expect(result.bytes).toBe(1048576)
    expect(result.rebuilds).toBe(2)
    const allowed = result.colours.map((hex) => Number.parseInt(hex.slice(1), 16))
    for (const [red, green, blue] of result.table) expect(allowed).toContain(red! * 65536 + green! * 256 + blue!)
    const differences = result.table.filter((rgb, x) => String(rgb) !== String(result.palette[x]![1])).length
    expect(differences).toBeLessThanOrEqual(1)
    expect(new Set(result.replaced.map(String))).toEqual(new Set(['0,0,0', '255,255,255']))
    expect(result.dithered).toEqual(result.repeat)
    expect(result.dithered).not.toEqual(Array(4).fill(result.replaced).flat())
    for (const [input, output] of result.palette) {
      const sample = oklab('#' + input.map((byte) => byte.toString(16).padStart(2, '0')).join(''))
      const distance = (ink: string) => oklab(ink).reduce((sum, value, index) => sum + (sample[index]! - value) ** 2, 0)
      const closest = result.colours.toSorted((a, b) => distance(a) - distance(b))[0]!
      expect(output).toEqual([1, 3, 5].map((index) => Number.parseInt(closest.slice(index, index + 2), 16)))
    }
  })

function close(actual: number[], expected: number[]) {
  for (const [index, byte] of actual.entries()) expect(Math.abs(byte - expected[index]!)).toBeLessThanOrEqual(2)
}
function haze(depth: number, light = [1, 1, 1]) {
  const share = Math.exp(-0.14 * (depth - 1.5))
  return [136, 102, 85].map((byte, i) => Math.round(byte * light[i]! * share + 255 * [0.2, 0.4, 0.7][i]! * (1 - share)))
}
function wall(bent: boolean, lumens = 500) {
  const cosine = bent ? Math.SQRT1_2 : 1
  const sun = bent ? 0 : 0.4 * Math.SQRT1_2
  const point = (lumens / 1000) * 0.75 ** 2 * 0.72 * (0.72 * cosine + 0.28)
  return haze(
    2,
    [1, 64 / 255, 0].map((channel) => 0.62 + sun + point * channel),
  )
}

for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25c a standalone stage draws lit sprites unlit and explains once on ' + api, async ({ page }) => {
    const warnings: string[] = []
    page.on('console', (message) => {
      if (
        message.type() === 'warning' &&
        message.text().includes('Add lightModule2D, or module3D with a look, to light the stage.')
      )
        warnings.push(message.text())
    })
    const errors = await openRenderPage(page, new URL('../../../../../tests/looks/cards.ts', import.meta.url))
    const pixel = await run<typeof import('../../../../../tests/looks/cards.ts'), 'standalone'>(page, 'standalone', api)
    expect(pixel).toEqual([173, 46, 91, 255])
    expect(warnings).toEqual([
      'Drawing a lit sprite unlit. Add lightModule2D, or module3D with a look, to light the stage.',
    ])
    expect(errors).toEqual([])
  })

for (const api of ['webgpu', 'webgl2'] as const)
  test('A-25g a Studio handle moves a stage light outside the captured picture on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../../../../tests/looks/lit-stage.ts', import.meta.url))
    const result = run<typeof Fixture, 'moveLamp'>(page, 'moveLamp', api)
    const canvas = page.locator('canvas[data-ready=yes]')
    await canvas.waitFor()
    const box = (await canvas.boundingBox())!
    // An inactive pointer cannot be captured. The next real drag must still work.
    await canvas.dispatchEvent('pointerdown', { pointerId: 99, clientX: box.x + 48, clientY: box.y + 48 })
    async function interrupt(end: 'pointercancel' | 'pointerup') {
      await canvas.evaluate((element: HTMLCanvasElement, type) => {
        element.addEventListener(
          'pointerdown',
          (event) => {
            element.dispatchEvent(new PointerEvent(type, { pointerId: event.pointerId }))
          },
          { once: true },
        )
      }, end)
      await page.mouse.move(box.x + 48, box.y + 48)
      await page.mouse.down()
      await page.mouse.move(box.x + 56, box.y + 48)
      await page.mouse.up()
    }
    await interrupt('pointercancel')
    await interrupt('pointerup')
    await page.mouse.move(box.x + 48, box.y + 48)
    await page.mouse.down()
    await page.mouse.move(box.x + 24, box.y + 48)
    await page.mouse.up()
    const moved = await result
    expect(errors).toEqual([])
    expect(moved).toMatchObject({ clean: true, selected: true, moved: true, excluded: 'out' })
    expect(moved.to[0]!).toBeLessThan(moved.from[0]!)
    expect(moved.to[1]!).toBeGreaterThan(moved.from[1]!)
  })

for (const api of ['webgpu', 'webgl2'] as const)
  test('M4A.0l the 2D runner dithers an exact two-colour ramp on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./palette.ts', import.meta.url))
    const result = await run<typeof import('./palette.ts'), 'paletteRunner'>(page, 'paletteRunner', api)
    expect(errors).toEqual([])
    const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    // Oklab lightness 0.5 is the midpoint between black and white.
    const middle = 1.055 * 0.125 ** (1 / 2.4) - 0.055
    function ramp(dither: number) {
      return Array.from({ length: 1024 }, (_, index) => {
        const place = order[Math.floor(index / 256) * 4 + (index % 4)]!
        const offset = ((place + 0.5) / 16 - 0.5) * dither * 2 ** (-1 / 3)
        return (index % 256) / 255 + offset > middle ? 255 : 0
      })
    }
    expect(result.exact).toEqual(ramp(0))
    expect(result.half).toEqual(ramp(0.5))
    expect(result.full).toEqual(ramp(1))
    expect(result.repeat).toEqual(result.full)
  })
