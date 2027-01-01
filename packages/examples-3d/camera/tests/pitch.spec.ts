import { chooseGalleryLanguage } from '../start.ts'
import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import type { Vector3D } from '@automataframework/core'
import type { Stage3D } from '@automataframework/3d'
import {
  buildCamera,
  buildFigure,
  buildLooks,
  buildModern,
  buildOrbit,
  buildPhysics,
  buildProps,
  buildSectors,
  buildTroupe,
  buildWorld,
} from '../../../../scripts/preview.ts'
import { options } from '../browser.ts'

test.use({ ...options, viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 })

// Points on one viewing ray project to the same row. Intersect two such rays to recover camera height.
function cameraHeight(page: Page, centre: readonly [number, number, number]) {
  return page.evaluate(([x, y, z]) => {
    const { stage, position, camera } = (
      globalThis as typeof globalThis & {
        __automata3D: { stage: Stage3D; position?(): Vector3D; camera?: { pivot3D: Vector3D | { value3D: Vector3D } } }
      }
    )['__automata3D']
    const rawPivot = camera?.pivot3D
    const pivot = rawPivot && 'value3D' in rawPivot ? rawPivot.value3D : rawPivot
    const origin = pivot ?? position?.() ?? { x, y: 0, z }
    const row = (height: number, depth: number) =>
      stage.project3D({ x: origin.x, y: origin.y + height, z: origin.z + depth }).y
    function slope(height: number) {
      const target = row(height, 0)
      let low = height - 1,
        high = height + 1
      for (let i = 0; i < 24; i++) {
        const middle = (low + high) / 2
        if (row(middle, -0.08) > target) low = middle
        else high = middle
      }
      return low - height
    }
    const base = pivot ? 0 : y
    const first = slope(base)
    return (pivot?.y ?? base) + (0.08 * first) / (first - slope(base + 0.08))
  }, centre)
}

for (const [name, build, centre] of [
  ['/camera/', buildCamera, [-3.5, 1.55, 0]],
  ['/orbit/', buildOrbit, [-3.5, 1.4, 0]],
  ['/sectors/', buildSectors, [4.5, 1.15, 1.6]],
  ['/looks/', buildLooks, [4, 0.85, 3.7]],
  ['/modern/', buildModern, [4.5, 0.98, 0.15]],
  ['/troupe/', buildTroupe, [4.5, 0.86, 3.6]],
  ['/figure/', buildFigure, [0, 0.85, 0]],
  ['/physics/', buildPhysics, [6, 2.35, 3]],
  ['/props/', buildProps, [4, 0.8, 3.7]],
  ['/world/', buildWorld, [0, 0.85, 0]],
] as const) {
  test(name + ' keeps the camera above the floor at both pitch limits', async ({ page }, info) => {
    test.setTimeout(300000)
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('game')
    await build(folder)
    await page.route('http://localhost' + name + '**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(name.length) || 'index.html') }),
    )
    await page.goto('http://localhost' + name + '?touch')
    await page.getByRole('button', { name: /to try/ }).tap()
    if (name === '/modern/' || name === '/looks/') await chooseGalleryLanguage(page)
    await page.getByRole('button', { name: 'Start', exact: true }).tap()
    await page.waitForFunction(() => window['__automata'].state().tick > 1)
    const height = () => cameraHeight(page, centre)
    async function hold(key: string) {
      await page.keyboard.down(key)
      const tick = await page.evaluate(() => window['__automata'].state().tick)
      await page.waitForFunction((start) => window['__automata'].state().tick > start + 65, tick)
      // The hall tilts in place. Sample the wall at the new aim height to keep both rays on screen.
      const limit =
        name === '/sectors/' ? await cameraHeight(page, [4.5, key === 'ArrowUp' ? 2.8 : -1.2, 1.6]) : await height()
      await page.keyboard.up(key)
      expect(limit).toBeGreaterThan(0.25)
      return limit
    }
    const start = await height()
    const up = await hold('ArrowUp')
    const down = await hold('ArrowDown')
    if (name === '/sectors/') {
      expect(up).toBeCloseTo(start)
      expect(down).toBeCloseTo(start)
    } else {
      expect(up).toBeLessThan(start)
      expect(down).toBeGreaterThan(start)
    }
  })
}
