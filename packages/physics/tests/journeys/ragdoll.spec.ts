import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { dropRagdoll } from '../fixtures/ragdoll/drop.ts'

test('a 12-bone ragdoll matches all ten Node checkpoints before and after a load', async ({ page }) => {
  const expected = await dropRagdoll()
  expect(expected.straight).toHaveLength(10)
  expect(expected.restored).toEqual(expected.straight)
  const code = await bundle(join(import.meta.dirname, '../fixtures/ragdoll/drop.ts'))
  const actual = await page.evaluate(async (script) => {
    const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
    try {
      return await (await import(url)).dropRagdoll()
    } finally {
      URL.revokeObjectURL(url)
    }
  }, code)
  expect(actual).toEqual(expected)
})
