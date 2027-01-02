import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Views from './second-views.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' second cameras keep their pictures, history and lifetime separate', async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('./second-views.ts', import.meta.url))
    const {
      api: actual,
      trace,
      clipped,
      original,
      label,
      pictures,
      next,
      start,
      end,
      edges,
      temporal,
    } = await run<typeof Views, 'cameras'>(page, 'cameras', api)
    expect(errors.slice(0, 3)).toEqual([])
    expect(actual).toBe(api)
    expect(label).toBe(1)
    expect(clipped).toEqual([0, 0, 0])
    expect(original[0]).toBeGreaterThan(100)
    expect(pictures[0]![1]).toBeGreaterThan(100)
    expect(pictures[1]).toEqual(original)
    expect(next).toEqual(pictures[0]!)
    expect(pictures[2]).toEqual(original)
    expect(trace.find((row) => row.node === 'Yard')).toMatchObject({
      skipped: true,
      reason: 'views',
      passes: 0,
      draws: 0,
    })
    for (const name of ['Gate', 'Hall'])
      expect(trace.find((row) => row.node === name + '/forward')).toMatchObject({ skipped: false, passes: 1 })
    expect(end).toEqual(start)
    expect(edges).toMatchObject([{ node: 'Monitor/sample.edge', skipped: false }])
    if (api === 'webgpu') {
      expect(temporal!.nodes).toEqual(expect.arrayContaining(['Left/temporal-aa', 'Right/temporal-aa']))
      expect(temporal!.nodes).not.toContain('Left/ambient-occlusion')
      expect(temporal!.still).toHaveLength(2)
      expect(temporal!.moved).toHaveLength(2)
      expect(temporal!.moved[0]).not.toEqual(temporal!.still[0])
      expect(temporal!.moved[1]).toEqual(temporal!.still[1]!)
    }
  })
