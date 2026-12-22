import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { bundle } from '../../../tests/lib/bundle.ts'
import type { Environment } from './environment-browser.ts'
test.use({
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu']) {
  test('Walls and moving doors block light while roofs shelter rain on ' + backend, async ({ page }) => {
    await page.route('http://localhost/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, 'environment-browser.ts')),
    })
    await page.waitForFunction(() => 'environment' in window)
    const result = await page.evaluate(() =>
      (window as Window & typeof globalThis & { environment: Environment }).environment(),
    )
    const folder = process.env.VINTAGE_SHOTS
    if (folder) {
      mkdirSync(folder, { recursive: true })
      for (const state of ['open', 'shut'] as const)
        writeFileSync(
          join(folder, backend + '-wall-' + state + '.png'),
          Buffer.from(result[state].split(',')[1]!, 'base64'),
        )
    }
    expect(result.released).toBe(0)
    expect(result.growth).toBe(8 * Float32Array.BYTES_PER_ELEMENT)
    expect(result.dryChanges).toBe(0)
    expect(result.reflections).toBeGreaterThan(1000)
    expect(result.darkened).toBeGreaterThan(1000)
    expect(result.errors).toEqual([])
    expect(result.backend).toBe(backend)
    expect(result.wall).toBe(0)
    expect(result.gate).toBeGreaterThan(15)
    expect(result.closed).toBe(0)
    expect(result.indoor).toBe(0)
    expect(result.outdoor).toBeGreaterThan(100)
  })
}
