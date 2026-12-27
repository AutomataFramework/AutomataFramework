import type { turns } from './browser.ts'
import { expect, test } from '@playwright/test'
import { loadShaders, openShaderPage } from '../../../../../scripts/shaders/page.ts'

test('CAM-59 the host compass follows the view through a turn', async ({ page }) => {
  await openShaderPage(page)
  const yard = await loadShaders<{ turns: typeof turns }>(page, 'packages/extensions/tests/features/compass/browser.ts')
  const headings = [0, 45, 90, 170, -170, -90]
  const views = await yard.evaluate((fixture, angles) => fixture.turns(angles), headings)
  expect(views.map(({ gate }) => gate?.share)).toEqual([0, -0.5, -1, -1, 1, 1])
  expect(views.map(({ gate }) => gate?.side)).toEqual(['on', 'on', 'on', 'left', 'right', 'on'])
  for (const [index, { facing, gate }] of views.entries()) {
    expect(facing.position2D).toEqual({ x: 3, y: -7 })
    expect(Math.abs(facing.degrees - headings[index]!)).toBeLessThan(1)
    expect(gate?.distance).toBe(5)
  }
})
