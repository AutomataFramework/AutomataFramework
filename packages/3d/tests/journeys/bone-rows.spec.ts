import { limitExtensions } from '../../../../tests/lib/three-extensions.ts'
import { renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { bendyFull87 } from '../lib/figure-fixture.ts'
import { glb } from '../lib/glb.ts'
import type { Exercise, Shared } from '../../../../tests/looks/bone-rows.ts'

declare global {
  interface Window {
    exerciseBoneRows: Exercise
    sharedBoneRows: Shared
  }
}

test.use({
  browserName: 'chromium',
  launchOptions: renderLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu'] as const)
  for (const look of ['plain', 'vintage', 'modern', 'shared'])
    test(`RST-101 every vertex follows its joints on ${backend} with ${look}`, async ({ page }) => {
      if (look === 'shared') await limitExtensions(page)
      await page.route('http://localhost/', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
      )
      await page.goto('http://localhost/')
      if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.addScriptTag({
        type: 'module',
        content: await bundle(join(import.meta.dirname, '../../../../tests/looks/bone-rows.ts')),
      })
      await page.waitForFunction(() => !!window.exerciseBoneRows)
      const file = glb(bendyFull87()).toString('base64')
      const result =
        look === 'shared'
          ? await page.evaluate(({ api, bytes }) => window.sharedBoneRows(api, bytes), { api: backend, bytes: file })
          : await page.evaluate(({ name, bytes }) => window.exerciseBoneRows(name, bytes), { name: look, bytes: file })
      expect(result.backend).toBe(backend)
      if (look !== 'shared') {
        expect(result).toMatchObject({ uploads: 2, remaining: 0 })
      }
      expect(result.full.count).toBe(128)
      expect(result.original.count).toBe(2268 + 87)
      expect(result.full.worst).toBeLessThanOrEqual(1)
      expect(result.original.worst).toBeLessThanOrEqual(1)
    })
