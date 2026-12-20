import type { RenderScene } from './browser.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { crate, glb } from '../../lib/glb.ts'
declare global {
  interface Window {
    renderScene: RenderScene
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
  test('3D-45 identical scene targets on ' + backend, async ({ page }) => {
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
    await page.waitForFunction(() => !!window.renderScene)
    expect(await page.evaluate(() => window.renderScene())).toEqual({
      backend,
      identical: true,
      visible: [2, 4, 5, 7, 8],
      hidden: [4, 5, 7, 8],
    })
  })
}
