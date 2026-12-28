import { test, expect } from '@playwright/test'
import { chromium3DLaunchOptions } from '../../../../../tests/lib/chromium-3d.ts'
import { loadShaders, openShaderPage } from '../../../../../scripts/shaders/page.ts'
import type * as Proof from './order-page.ts'

test.use({ launchOptions: chromium3DLaunchOptions() })
for (const backend of ['webgpu', 'webgl2']) {
  test(`splat vertex order selects a different row on ${backend}`, async ({ page }) => {
    await openShaderPage(page)
    const proof = await loadShaders<typeof Proof>(page, 'packages/3d/tests/features/splat-surface/order-page.ts')
    const result = await proof.evaluate(({ readOrder }, gl) => readOrder(gl), backend === 'webgl2')
    expect(result).toEqual({ webgpu: backend === 'webgpu', blue: [0, 0, 255, 255], red: [255, 0, 0, 255] })
  })
}
