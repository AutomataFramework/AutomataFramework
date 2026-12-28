import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { poseReport } from '../fixtures/pose-leaks.ts'
import { report, sample } from '../features/bake/pose-report.ts'
import { template } from '../features/rig/templates.ts'

test('M4A.1e check poses and layer leaks match the Node and Bun report', async ({ page }) => {
  const content = await bundle(import.meta.dirname + '/../fixtures/pose-leaks.ts')
  await page.addScriptTag({ type: 'module', content })
  const { mesh, splats } = sample()
  const result = await page.evaluate(
    (input) => (globalThis as typeof globalThis & { poseReport: typeof poseReport }).poseReport(input),
    { rig: template('boy'), mesh: Array.from(mesh), splats: Array.from(splats) },
  )
  expect(result).toBe(JSON.stringify(report()))
})
