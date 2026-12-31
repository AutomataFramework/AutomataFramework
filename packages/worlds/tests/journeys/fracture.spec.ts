import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { record } from '../../../world-builder/tests/features/fracture/environment.ts'
import { rooms } from '../features/occlusion/rooms.ts'
import type { proof } from '../lib/fracture.ts'

test('a live fracture draws capped shards and restores only the opening', async ({ page }) => {
  const source = await bundle(join(import.meta.dirname, '../lib/fracture.ts'))
  const hashes = await page.evaluate(
    async ({ code, world, bytes }) => {
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      try {
        const fixture: { proof: typeof proof } = await import(url)
        return await fixture.proof(world, bytes, 'low', true)
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    { code: source, world: rooms(), bytes: Array.from(record()) },
  )
  expect(hashes).toHaveLength(11)
})
