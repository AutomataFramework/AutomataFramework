import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { proof } from '../lib/detachment.ts'

test('detached regions match every headless tick across a save and load', async ({ page }) => {
  const { off } = await proof()
  const code = await bundle(join(import.meta.dirname, '../lib/detachment.ts'))
  const actual = await page.evaluate(async (script) => {
    const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
    try {
      return await (await import(url)).proof()
    } finally {
      URL.revokeObjectURL(url)
    }
  }, code)
  expect(actual).toEqual({ off, on: off, restoredOn: off, restoredOff: off })
})
