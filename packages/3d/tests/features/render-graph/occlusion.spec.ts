import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './occlusion.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

function difference(first: number[], second: number[], left: number, top: number, width: number, height: number) {
  let sum = 0
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++)
      for (let channel = 0; channel < 3; channel++) {
        const index = 4 * (320 * y + x) + channel
        sum += first[index]! - second[index]!
      }
  return sum / (3 * width * height)
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' separates ambient occlusion from sun contacts', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./occlusion.ts', import.meta.url))
    const { backend, gpu, ...frames } = await run<typeof Fixture, 'room'>(page, 'room', api)
    expect(errors).toEqual([])
    expect(backend).toBe(api)
    test.info().annotations.push({ type: 'GPU', description: gpu })
    for (const [name, capture] of Object.entries(frames)) {
      expect(capture.repeat, name).toBe(true)
      expect(
        capture.trace.filter((row) => row.skipped),
        name,
      ).toEqual([expect.objectContaining({ node: 'late-cards', reason: 'no late draw' })])
    }
    const { off, on, lit, before, after, omitted } = frames
    expect(off.trace.map((row) => row.node)).not.toContain('ambient-occlusion')
    expect(on.trace.map((row) => row.node)).toContain('ambient-occlusion')
    // Six rows touch the box. The next strip of floor is beyond the march.
    expect(difference(off.pixels, on.pixels, 140, 113, 40, 6)).toBeGreaterThan(6)
    expect(difference(off.pixels, on.pixels, 140, 123, 40, 6)).toBe(0)
    expect(before.trace.map((row) => row.node)).toEqual(['shadow', 'forward', 'late-cards', 'screen'])
    expect(after.trace.map((row) => row.node)).toEqual([
      'shadow',
      'forward',
      'ambient-occlusion',
      'finish',
      'late-cards',
      'screen',
    ])
    // The left wall casts across half the floor, including the left foot of the box.
    expect(difference(lit.pixels, before.pixels, 20, 50, 135, 105)).toBeGreaterThan(40)
    expect(difference(lit.pixels, before.pixels, 245, 50, 60, 105)).toBeLessThan(1)
    expect(difference(before.pixels, after.pixels, 140, 113, 15, 6)).toBeGreaterThan(5)
    expect(after.error).toBeLessThanOrEqual(1)
    expect(omitted.error).toBeLessThanOrEqual(1)
    expect(omitted.pixels.findIndex((v, i) => v !== after.pixels[i])).toBe(-1)
  })
