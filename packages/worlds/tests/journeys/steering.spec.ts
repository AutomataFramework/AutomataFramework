import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { crossSquare } from '../features/steering/square.ts'

test('M4B.7f 32 walkers replay 1200 crossing ticks with the same hashes', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, '../features/steering/square.ts'))
  const replay = await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    try {
      const square: typeof import('../features/steering/square.ts') = await import(url)
      return square.crossSquare(true)
    } finally {
      URL.revokeObjectURL(url)
    }
  }, content)
  expect(replay).toEqual(crossSquare(false))
  expect(replay.arrived).toBe(32)
  expect(replay.hashes.at(-1)).toBe('3ca1f34d0f9f45c7')
})
