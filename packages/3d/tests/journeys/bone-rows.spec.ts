import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { bendyFull87 } from '../lib/figure-fixture.ts'
import { glb } from '../lib/glb.ts'
import type { Exercise } from '../../../../tests/looks/bone-rows.ts'

declare global {
  interface Window {
    exerciseBoneRows: Exercise
  }
}

test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu'])
  for (const look of ['plain', 'vintage', 'modern'])
    test(`RST-101 every vertex follows its joints on ${backend} with ${look}`, async ({ page }) => {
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
      const result = await page.evaluate(({ name, bytes }) => window.exerciseBoneRows(name, bytes), {
        name: look,
        bytes: glb(bendyFull87()).toString('base64'),
      })
      expect(result.backend).toBe(backend)
      expect(result.uploads).toBe(2)
      expect(result.remaining).toBe(0)
      expect(result.full.count).toBe(128)
      expect(result.original.count).toBe(2268 + 87)
      expect(result.full.worst).toBeLessThanOrEqual(1)
      expect(result.original.worst).toBeLessThanOrEqual(1)
    })
