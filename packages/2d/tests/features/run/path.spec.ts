import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { loadShaders, openShaderPage } from '../../../../../scripts/shaders/page.ts'
import { path2D, pathPoint2D, pathLength2D } from '../../../src/scene/path.ts'
import type * as Paths from '../../../src/scene/path.ts'

test('the browser samples a patrol with the same bits as the host', async ({ page }) => {
  const path = path2D.schema.parse(JSON.parse(readFileSync('docs/examples/path2D.json', 'utf8')))
  const places = [0, 0.17, 1.325, 3.999, 2.75, 0.17, 4]
  await openShaderPage(page)
  const paths = await loadShaders<typeof Paths>(page, 'packages/2d/src/scene/path.ts')
  const bytes = await paths.evaluate(
    (api, input) => {
      const samples = input.places.flatMap((at) => {
        const { x, y } = api.pathPoint2D(input.path, at)
        return [x, y, api.pathLength2D(input.path, at)]
      })
      return Array.from(new Uint8Array(new Float64Array(samples).buffer))
    },
    { path, places },
  )
  const samples = places.flatMap((at) => {
    const { x, y } = pathPoint2D(path, at)
    return [x, y, pathLength2D(path, at)]
  })
  expect(bytes).toEqual(Array.from(new Uint8Array(new Float64Array(samples).buffer)))
})
