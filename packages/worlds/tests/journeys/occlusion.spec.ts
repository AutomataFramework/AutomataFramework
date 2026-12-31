import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { rooms } from '../features/occlusion/rooms.ts'
import type { renderTone } from '../features/occlusion/tone.ts'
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

test('M4B.7i a closed sector door halves bass and muffles treble until it opens', async ({ page }) => {
  const source = await bundle(resolve(import.meta.dirname, '../features/occlusion/tone.ts'))
  const [bass, treble] = await page.evaluate(
    async (input) => {
      Object.assign(globalThis, { process: { env: { NODE_ENV: 'test' } } })
      const url = URL.createObjectURL(new Blob([input.source], { type: 'text/javascript' }))
      try {
        const tone: { renderTone: typeof renderTone } = await import(url)
        async function compare(frequency: number) {
          const closed = await tone.renderTone(input.world, frequency, true)
          const open = await tone.renderTone(input.world, frequency, false)
          return { closed: closed.why, open: open.why, ratio: closed.peak / open.peak }
        }
        return [await compare(250), await compare(12000)] as const
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    { source, world: rooms() },
  )
  expect(bass.closed).toContainEqual({ what: 'wall', factor: 0.5 })
  expect(bass.open.some(({ what }) => what === 'wall')).toBe(false)
  expect(bass.ratio).toBeCloseTo(0.5, 2)
  expect(treble.ratio).toBeGreaterThan(0)
  expect(treble.ratio).toBeLessThan(0.2)
})
