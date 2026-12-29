import { expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { poseReport } from '../fixtures/pose-leaks.ts'
import { report, sample } from '../features/bake/pose-report.ts'
import { template } from '../features/rig/templates.ts'

type PosePage = typeof globalThis & { poseReport: typeof poseReport }

test('M4A.1e check poses and layer leaks match the Node and Bun report', async ({ page }) => {
  const content = await bundle(import.meta.dirname + '/../fixtures/pose-leaks.ts')
  await page.addScriptTag({ type: 'module', content })
  await page.waitForFunction(() => typeof (globalThis as Partial<PosePage>).poseReport === 'function')
  const { mesh, splats } = sample()
  const result = await page.evaluate((input) => (globalThis as PosePage).poseReport(input), {
    rig: template('boy'),
    mesh: Array.from(mesh),
    splats: Array.from(splats),
  })
  expect(result).toBe(JSON.stringify(report()))
})
