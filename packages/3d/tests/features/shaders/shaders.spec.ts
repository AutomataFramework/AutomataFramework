import { expect, test, type Page } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { referenceLook, samples } from '../../lib/reference-looks.ts'
import * as reference from './reference.ts'
import type * as Checks from './shaders-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
type ShaderChecks = typeof Checks
const open = (page: Page) => openRenderPage(page, new URL('./shaders-page.ts', import.meta.url))
const { rows: _rows, ...functions } = reference

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ': every shared function gives the numbers of its reference', async ({ page }) => {
    const errors = await open(page)
    const found = await run<ShaderChecks, 'functions'>(page, 'functions', api)
    for (const [name, { cases, expected }] of Object.entries(functions)) {
      const wanted = cases.map((given) => expected(given.map(Math.fround), api === 'webgl2'))
      const results = found[name as keyof typeof found]
      expect(results).toHaveLength(cases.length)
      const apart = wanted.flatMap((numbers, index) =>
        numbers.map((value, at) => Math.abs(value - results[index]![at]!) / Math.max(1, Math.abs(value))),
      )
      expect(Math.max(...apart), name).toBeLessThan(1e-5)
    }
    expect(errors).toEqual([])
  })

  test(api + ': both looks are the picture of their reference', async ({ page }) => {
    const errors = await open(page)
    const { plain, automata } = await run<ShaderChecks, 'looks'>(page, 'looks', api)
    expect(plain).toEqual([...referenceLook(samples(), true, 0.1, 100)])
    expect(automata).toEqual([...referenceLook(samples(), false, 0.1, 100)])
    expect(new Set(automata).size).toBeGreaterThan(20)
    expect(errors).toEqual([])
  })
}
