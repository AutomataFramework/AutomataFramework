import { limitExtensions, threeExtensions } from '../../../../tests/lib/three-extensions.ts'
import { statue } from '../features/splat-surface/statue.ts'
import { renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { test, expect, type Browser } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { FiguresPage } from '../features/figures/browser.ts'
import { files } from '../features/figures/files.ts'
declare global {
  interface Window {
    figures: FiguresPage
  }
}
// Chromium masks gl.RENDERER as "WebKit WebGL". Ask the browser which adapter backs ANGLE.
async function adapter(browser: Browser) {
  const session = await browser.newBrowserCDPSession()
  try {
    const { gpu } = await session.send('SystemInfo.getInfo')
    return String(gpu.auxAttributes?.glRenderer ?? gpu.devices[0]?.deviceString)
  } finally {
    await session.detach()
  }
}
test.use({
  browserName: 'chromium',
  launchOptions: renderLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu'])
  test('FIG-23 to FIG-27 software ' + backend, async ({ page, browser }, info) => {
    await limitExtensions(page)
    const hardware = !(await adapter(browser)).toLowerCase().includes('swiftshader')
    let data = files('mesh')
    await page.route('http://localhost/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice(1)
      if (!path)
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' })
      const body = data.get(path)
      return body ? route.fulfill({ body }) : route.fulfill({ status: 404 })
    })
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, '../features/figures/browser.ts')),
    })
    await page.waitForFunction(() => !!window.figures)
    const start = () => page.evaluate((native) => window.figures.start(native), hardware)
    const draw = (index: number, ticks: number, crate?: number) =>
      page.evaluate(([game, tick, z]) => window.figures.draw(game, tick, z), [index, ticks, crate] as const)
    const masks: string[] = []
    async function check(index: number, surface: string) {
      await start()
      for (const ticks of [0, 15, 30, 45]) {
        // oxlint-disable-next-line no-await-in-loop
        const result = await draw(index, ticks)
        expect(result.backend).toBe(backend)
        expect(result.extensions.every((name: string) => (threeExtensions as readonly string[]).includes(name))).toBe(
          true,
        )
        expect(result.errors, surface + ' tick ' + ticks).toEqual({ owner: 0, depth: 0, colour: 0 })
        if (ticks === 0) masks.push(result.mask)
        if (process.env.FIGURE_SHOTS)
          // oxlint-disable-next-line no-await-in-loop
          await page
            .locator('canvas')
            .nth(index)
            .screenshot({
              path: join(
                process.env.FIGURE_SHOTS,
                info.project.name + '-' + backend + '-' + surface + '-' + ticks + '.png',
              ),
            })
      }
    }
    await check(0, 'mesh')
    data = files('splat')
    await check(1, 'splat')
    expect(masks[0] === masks[1]).toBe(false)
    expect((await draw(0, 0)).mask === masks[0]).toBe(true)
    async function occlusion(index: number) {
      const behind = await draw(index, 0, -1)
      const front = await draw(index, 0, 1)
      expect(behind.centre).toBe(82)
      expect(front.centre).toBe(41)
      expect(front.depth).toBeLessThan(behind.depth!)
    }
    await occlusion(0)
    await occlusion(1)
    data = files()
    await start()
    expect((await draw(2, 0)).mask === masks[0]).toBe(true)
    data = files('splat')
    data.delete('bendy.splat.glb')
    const message =
      'hero has "surface": "splat", but bendy.splat.glb is not there. Run `automata bake`, or set "surface": "mesh" in hero.json.'
    await expect(start()).rejects.toThrow(message)
    await expect(page.locator('body')).toHaveText(message)
  })

for (const backend of ['webgl2', 'webgpu'] as const)
  test('A-22a robot and twelve clothed figures on ' + backend, async ({ page, browser }) => {
    await limitExtensions(page)
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, '../features/figures/browser.ts')),
    })
    await page.waitForFunction(() => !!window.figures)
    const result = await page.evaluate(({ api, bytes, renderer }) => window.figures.shared(api, bytes, renderer), {
      renderer: await adapter(browser),
      api: backend,
      bytes: statue().toString('base64'),
    })
    expect(errors).toEqual([])
    expect(result.backend).toBe(backend)
    const clean = { owner: 0, depth: 0, colour: 0 }
    for (const [pose, picture] of Object.entries(result.robot)) {
      expect(picture.count).toBe(287)
      expect(picture.box).toBe(true)
      expect(picture.visible).toBeGreaterThan(0)
      expect(picture.errors, pose).toEqual(clean)
    }
    for (const look of ['visible', 'vintage', 'modern'] as const) {
      expect(result.robot.behind[look]).toBeGreaterThan(0)
      expect(result.robot.through[look]).toBeGreaterThan(result.robot.behind[look])
      expect(result.robot.front[look]).toBeGreaterThan(result.robot.through[look])
    }
    expect(result.dressed.errors).toEqual(clean)
    expect(result.dressed.vintage).toEqual({ labels: 0, depth: 0 })
    expect(result.dressed.modern).toEqual({ labels: 0, depth: 0 })
    expect(result.dressed.owners).toEqual([0, ...Array.from({ length: 12 }, (_, index) => 513 + index)])
  })
