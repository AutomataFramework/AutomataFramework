import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Stage3D, Targets } from '@automataframework/3d'
import { buildCorners } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'corner-light-'))
  await buildCorners(folder)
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
  const { owner, colour, width } = await read()
  // The back of the recess borders the floor below and the two returns on either side.
  const floor = [],
    walls = [],
    centre = []
  for (const [index, id] of owner.entries()) {
    if (id !== 5) continue
    const value = index * 4
    if (owner[index + width] === 1 || owner[index - width] === 1) floor.push(value)
    else if (owner[index - 1] === 4 || owner[index + 1] === 6) walls.push(value)
    else if ([width, -width, 1, -1].every((step) => owner[index + step * Math.round(width / 16)] === id))
      centre.push(value)
  }
  const mean = (values: number[]) =>
    values.reduce((sum, i) => sum + colour[i]! + colour[i + 1]! + colour[i + 2]!, 0) / (3 * values.length)
  return {
    backend: stage.rendererName3D(),
    floor: mean(floor),
    walls: mean(walls),
    centre: mean(centre),
    counts: [floor.length, walls.length, centre.length],
  }
}

for (const backend of ['webgpu', 'webgl2'])
  for (const size of [
    { width: 1280, height: 720 },
    { width: 360, height: 640 },
  ])
    test(backend + ' shades baked corners in Modern and Vintage at ' + size.width, async ({ page }) => {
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
      await page.route('http://localhost/corners/**', (route) =>
        route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(9) || 'index.html') }),
      )
      const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
      async function compare(corners: string) {
        await page.goto('http://localhost/corners/?corners=' + corners)
        expect(errors).toEqual([])
        await button(/^(Tap|Click) to try$/).tap()
        await button('Start').tap()
        async function capture(look: string) {
          await expect(page.getByRole('group', { name: 'Style: ' + look })).toBeVisible()
          const values = await page.evaluate(sample)
          expect(values.backend).toBe(backend)
          if (process.env.CORNER_SCREENSHOTS && corners === 'on')
            await page.screenshot({
              path: join(process.env.CORNER_SCREENSHOTS, [look.toLowerCase(), backend, size.width].join('-') + '.png'),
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
      if (process.env.CORNER_SCREENSHOTS) console.log({ off, on })
      for (const look of ['modern', 'vintage'] as const) {
        expect(Math.min(...on[look].counts)).toBeGreaterThan(5)
        expect(off[look].floor - on[look].floor).toBeGreaterThan(3)
        expect(off[look].walls - on[look].walls).toBeGreaterThan(3)
        expect(Math.abs(off[look].centre - on[look].centre)).toBeLessThan(2)
      }
    })
