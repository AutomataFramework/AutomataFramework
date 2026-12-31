import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { rooms } from '../features/occlusion/rooms.ts'
import { answers } from '../features/occlusion/rays.ts'

test('M4B.7g the browser agrees with Node on 10,000 sector rays', async ({ page }) => {
  const source = await bundle(resolve(import.meta.dirname, '../features/occlusion/rays.ts'))
  const world = rooms()
  const observed = await page.evaluate(
    async (input) => {
      const url = URL.createObjectURL(new Blob([input.source], { type: 'text/javascript' }))
      try {
        const rays: typeof import('../features/occlusion/rays.ts') = await import(url)
        return rays.answers(input.world)
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    { source, world },
  )
  expect(observed).toEqual(answers(world))
})
