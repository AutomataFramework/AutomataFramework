import type { RenderCrate } from './browser.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { crate, glb } from '../../lib/glb.ts'
declare global {
  interface Window {
    renderCrate: RenderCrate
  }
}
let built: Promise<string> | undefined
test.use({
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu']) {
  test('3D-17 textured crate in bind pose on ' + backend, async ({ page }) => {
    await page.route('http://localhost/**', (route) =>
      route.request().url().endsWith('.glb')
        ? route.fulfill({ body: glb(crate(true)) })
        : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await (built ??= bundle(join(import.meta.dirname, 'browser.ts'))),
    })
    await page.waitForFunction(() => !!window.renderCrate)
    expect(await page.evaluate(() => window.renderCrate())).toEqual({ backend, owner: 0, depth: 0, colour: 0 })
  })
}
