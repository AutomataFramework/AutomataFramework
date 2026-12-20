import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { heroFiles } from '../lib/figure-fixture.ts'
import { glb } from '../lib/glb.ts'
import type { Exercise } from '../features/frame-pipeline/browser.ts'

declare global {
  interface Window {
    exercise: Exercise
  }
}
test.use({
  deviceScaleFactor: 1,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})

for (const backend of ['webgl2', 'webgpu'])
  test('RST-14 and RST-85 switch looks and read frame targets on ' + backend, async ({ page }) => {
    const data = heroFiles('mesh').set('crate.glb', glb())
    await page.route('http://localhost/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice(1)
      if (!path) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
      const body = data.get(path)
      return body ? route.fulfill({ body }) : route.fulfill({ status: 404 })
    })
    await page.goto('http://localhost/?look=automata')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, '../features/frame-pipeline/browser.ts')),
    })
    await page.waitForFunction(() => !!window.exercise)
    const result = await page.evaluate(() => window.exercise())
    expect(result.backend).toBe(backend)
    expect(result.native).toEqual({ kind: backend, counts: [0, 512, 0] })
    expect(result.extensions).toBe(0)
    expect(result.pending).toBe('pixelated')
    expect(result.order).toEqual(['solid', 'present', 'solid', 'present', 'solid', 'present'])
    for (const frame of [result.initial, result.plain, result.restored]) {
      expect(frame.matching).toBe(true)
      expect(frame.owners).toEqual([82, 4097])
      expect(frame.format).toEqual(['rgba8unorm', 'depth24plus', 'r16uint'])
      expect(frame.hash).toBe(result.hash)
      expect(frame.point).toEqual(result.initial.point)
    }
    expect(result.plain.pixel).not.toEqual(result.initial.pixel)
    expect(result.restored).toEqual(result.initial)
  })
