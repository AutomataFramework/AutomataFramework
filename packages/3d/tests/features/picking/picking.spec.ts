import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Fixture from './fixture.ts'
test.use({ launchOptions: renderLaunchOptions() })
for (const api of ['webgpu', 'webgl2'] as const)
  test('A-29 owner and sprite picks in both projections on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./fixture.ts', import.meta.url))
    const result = await run<typeof Fixture, 'hits'>(page, 'hits', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    const wall = ['4097', '4097'],
      sprite = ['513', '513'],
      cutout = ['513', '4097']
    for (const row of result.results) {
      expect(row.solid).toEqual({ owner: cutout, main: cutout, pane: cutout })
      for (const hit of [row.blend, row.raw]) expect(hit).toEqual({ owner: wall, main: sprite, pane: sprite })
      for (const hit of [row.behind, row.hidden]) expect(hit).toEqual({ owner: wall, main: wall, pane: wall })
    }
    for (const hit of result.mesh) expect(hit?.distance).toBeCloseTo(4.9, 4)
    expect([result.faint, result.outlined]).toEqual(['faint', 'outlined'])
    expect(result.gizmo).toBe('handle')
    expect(result.next).toBe('object')
    expect(result.ground?.id).toBe('terrain')
    expect(result.ground?.position3D?.z).toBeCloseTo(4.9)
  })
