import { radialMap } from '../../../src/light/reference.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Checks from '../../lib/radial-depth.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

const width = 256
const row = width * 4
const distance = (depth: number) => 128 / (128 - 127 * depth)

// Intersect the texel's centre ray with |x| + |y| = 40, independently of the clipped geometry.
function reference(x: number, y: number) {
  const horizontal = Math.abs(x) >= Math.abs(y)
  const face = horizontal ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3
  const axis = Math.max(Math.abs(x), Math.abs(y))
  const place = (horizontal ? y : x) / axis
  const column = Math.min(width - 1, Math.floor(((1 + place) * width) / 2))
  const slope = ((column + 0.5) * 2) / width - 1
  const blocker = 40 / (1 + Math.abs(slope))
  return { face, column, blocker, shadow: axis > blocker + 0.5 }
}

function checkSeams({ pixels, depths }: { pixels: number[]; depths: number[] }) {
  const edges = [-1, 1].flatMap((x) => [-1, 1].map((y) => [8 * x, 32 * y, 32 * x, 8 * y] as const))
  const sample = radialMap(edges, 128, row)
  for (const signX of [-1, 1])
    for (const signY of [-1, 1])
      for (const extent of [18, 22])
        for (const offset of [-1, 0, 1]) {
          const x = signX * (extent + offset)
          const y = signY * extent
          const { face, column, blocker, shadow } = reference(x, y)
          const result = sample(x, y)
          expect(result).toMatchObject({ face, column, shadow })
          expect(result.blocker).toBeCloseTo(blocker, 8)
          expect(shadow).toBe(extent === 22)
          const pixel = ((y + 32) * 64 + x + 32) * 4
          expect(pixels.slice(pixel, pixel + 3), String([x, y])).toEqual([face, column, shadow ? 255 : 0])
          expect(distance(depths[row + face * width + column]!)).toBeCloseTo(blocker, 3)
        }
}

function checkWall(depths: number[]) {
  expect(depths).toHaveLength(row * 3)
  expect(depths.slice(0, row)).toEqual(Array(row).fill(1))
  expect(depths.slice(2 * row)).toEqual(Array(row).fill(1))
  for (let index = 0; index < row; index++) {
    const face = Math.floor(index / width)
    const slope = (((index % width) + 0.5) * 2) / width - 1
    const depth = depths[row + index]!
    if (face === 0) expect(distance(depth)).toBeCloseTo(12, 3)
    else if (face !== 2 && slope > 0.25) expect(distance(depth)).toBeCloseTo(12 / slope, 3)
    else expect(depth).toBe(1)
  }
}

for (const api of ['webgpu', 'webgl2'] as const)
  test('RL-1 radial depth crosses diagonals and stays in its faces and row on ' + api, async ({ page, browser }) => {
    const errors = await openRenderPage(page, new URL('../../lib/radial-depth.ts', import.meta.url))
    const result = await run<typeof Checks, 'proof'>(page, 'proof', api)
    console.log(browser.browserType().name(), browser.version(), result.api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    checkSeams(result.seams)
    checkWall(result.wall)
  })

for (const api of ['webgpu', 'webgl2'] as const)
  test('RL-1 scene and hand draws share one frame and respect limits on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/light-frame.ts', import.meta.url))
    const results = await run<typeof import('../../lib/light-frame.ts'), 'frames'>(page, 'frames', api)
    expect(errors).toEqual([])
    expect(results.calls).toEqual(['before', '64x64'])
    expect(results.reports).toEqual([
      {
        quality: 'low',
        lights: 1,
        shadowLights: 1,
        segments: 4,
        instances: 4,
        groundShadows: 1,
        lowered: [{ setting: 'torch', reason: 'maximumLights' }],
      },
      { quality: 'high', lights: 2, shadowLights: 2, segments: 4, instances: 8, groundShadows: 1, lowered: [] },
      { quality: 'high', lights: 1, shadowLights: 1, segments: 0, instances: 0, groundShadows: 0, lowered: [] },
    ])
  })
