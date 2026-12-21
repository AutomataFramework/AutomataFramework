import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildLooks } from '../../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
type Browser = typeof globalThis & {
  __automata3D: { read(): Promise<Targets3D>; yaw(): number; rendererName3D(): string }
}
test.use({
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-67, RST-68 explore the Vintage courtyard on ' + backend, async ({ page }, info) => {
    const folder = info.outputPath('looks')
    await buildLooks(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/looks/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const open = async (query: string) => {
      await page.goto('http://localhost/looks/' + query)
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    }
    await open('')
    const buttons = page.getByRole('button')
    async function sample() {
      return page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const { owner, colour } = await (globalThis as Browser)['__automata3D'].read()
        return {
          left: owner.filter((id) => id === 60001).length,
          right: owner.filter((id) => id === 60002).length,
          wall: owner.filter((id) => id > 1 && id < 100).length,
          value: colour.reduce((a, b) => a + b, 0),
        }
      })
    }
    const day = await sample()
    expect(Math.min(day.left, day.right, day.wall)).toBeGreaterThan(500)
    const values = [day.value]
    for (const name of ['Dusk', 'Night', 'Rain', 'Fog']) {
      // oxlint-disable-next-line no-await-in-loop
      await buttons.first().tap()
      // oxlint-disable-next-line no-await-in-loop
      await expect(buttons.first()).toContainText(name)
      // oxlint-disable-next-line no-await-in-loop
      values.push((await sample()).value)
    }
    expect(new Set(values).size).toBe(5)
    const canvas = page.locator('canvas')
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() !== 0)
    await page.keyboard.up('ArrowRight')
    await buttons.last().tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() === 0)
    // Headless pages reject native lock. Exercise the canvas listener and the browser change event.
    await canvas.evaluate((target) => {
      function lock(active: boolean) {
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: active ? target : null })
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      target.requestPointerLock = async () => lock(true)
      document.exitPointerLock = () => lock(false)
    })
    await canvas.click()
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
    await page.keyboard.press('KeyP')
    await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await buttons.nth(2).tap()
    await buttons.nth(3).tap()
    await buttons.nth(4).tap()
    await expect(page.locator('[aria-pressed=true]')).toHaveCount(4)
    expect((await sample()).left).not.toBe(day.left)
    await open('?atmosphere=dusk&palette=resurrect64&edges=1&crt=1&surface=splat')
    await expect(buttons.first()).toContainText('Dusk')
    await expect(page.locator('[aria-pressed=true]')).toHaveCount(4)
    expect(errors).toEqual([])
  })
}
