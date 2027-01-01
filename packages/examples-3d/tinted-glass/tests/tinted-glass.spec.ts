import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Stage3D, Targets } from '@automataframework/3d'
import { buildTintedGlass } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'glass-light-'))
  await buildTintedGlass(folder)
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})

async function sample() {
  const { read, stage } = (
    globalThis as typeof globalThis & {
      __automata3D: { read(): Promise<Targets>; stage: Stage3D }
    }
  )['__automata3D']
  await read()
  const { owner, colour, width, height } = await read()
  const rgb = [0, 0, 0]
  let count = 0
  // Follow the floor from the far wall. Portrait framing shows more foreground.
  for (let x = Math.round(width * 0.4); x < width * 0.6; x++) {
    let start = 0
    while (start < height && owner[start * width + x] !== 1) start++
    for (let y = start + Math.ceil(width * 0.03); y < start + width * 0.08; y++) {
      const index = y * width + x
      if (owner[index] !== 1) continue
      for (let channel = 0; channel < 3; channel++) rgb[channel]! += colour[4 * index + channel]!
      count++
    }
  }
  const [red, green, blue] = rgb.map((sum) => Math.round(sum / count))
  return { backend: stage.rendererName3D(), count, red, green, blue, dominance: red! - Math.max(green!, blue!) }
}

for (const backend of ['webgpu', 'webgl2'])
  for (const size of [
    { width: 1280, height: 720 },
    { width: 360, height: 640 },
  ])
    test(backend + ' tints the floor in Modern and Vintage at ' + size.width, async ({ page }, info) => {
      test.setTimeout(120000)
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await page.setViewportSize(size)
      await limitExtensions(page)
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.route('http://localhost/tinted-glass/**', (route) =>
        route.fulfill({
          path: join(folder, new URL(route.request().url()).pathname.slice('/tinted-glass/'.length) || 'index.html'),
        }),
      )
      const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
      async function compare(tint: string) {
        await page.goto('http://localhost/tinted-glass/?tint=' + tint)
        expect(errors).toEqual([])
        await button(/^(Tap|Click) to try$/).tap()
        await button('Start').tap()
        async function capture(look: string) {
          await expect(page.getByRole('group', { name: 'Style: ' + look })).toBeVisible()
          const values = await page.evaluate(sample)
          expect(values.backend).toBe(backend)
          if (process.env.TINT_SCREENSHOTS)
            await page.screenshot({
              path: join(
                process.env.TINT_SCREENSHOTS,
                [info.project.name, backend, size.width, look.toLowerCase(), tint].join('-') + '.png',
              ),
            })
          return values
        }
        const modern = await capture('Modern')
        await button('Look').tap()
        const vintage = await capture('Vintage')
        return { modern, vintage }
      }
      const off = await compare('off')
      const on = await compare('on')
      expect(errors).toEqual([])
      if (process.env.TINT_SCREENSHOTS) console.log({ off, on })
      for (const look of ['modern', 'vintage'] as const) {
        expect(on[look].count).toBeGreaterThan(100)
        expect(off[look].count).toBe(on[look].count)
        expect(Math.abs(off[look].dominance)).toBeLessThan(15)
        expect(on[look].dominance).toBeGreaterThan(35)
        expect(on[look].red! - off[look].red!).toBeGreaterThan(25)
      }
    })
