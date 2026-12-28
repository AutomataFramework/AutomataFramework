import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { PosePage } from '../fixtures/pose-numbers/page.ts'
import { glb } from '../lib/glb.ts'
import { bendy } from '../lib/figure-fixture.ts'

test('FIG-14 both runs match all 112 committed numbers', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, '../fixtures/pose-numbers/page.ts'))
  await page.addScriptTag({ type: 'module', content })
  await page.waitForFunction(() => typeof (window as typeof window & Partial<PosePage>).checkPose === 'function')
  const results = await page.evaluate(
    (bytes) => (window as typeof window & PosePage).checkPose(bytes),
    Array.from(glb(bendy())),
  )
  expect(results).toEqual([true, true])
})
