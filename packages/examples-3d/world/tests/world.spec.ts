import { start, resume } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildWorld } from '../../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    read(): Promise<Targets3D>
    rendererName3D(): string
    yaw(): number
    position(): { x: number; y: number; z: number }
  }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
for (const backend of ['webgl2', 'webgpu'])
  test('RST-19, RST-67, RST-68 cross the harbour and return on ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('world')
    await buildWorld(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/world/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )

    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addInitScript(() => {
      const host = globalThis as Browser
      host.button = -1
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [
          {
            index: 0,
            connected: true,
            mapping: 'standard',
            axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({
              pressed: host.button === i,
              value: Number(host.button === i),
            })),
          },
        ],
      })
    })
    await page.goto('http://localhost/world/?touch')
    await start(page)
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    const pixels = await page.evaluate(async () => {
      const { owner } = await (globalThis as Browser)['__automata3D'].read()
      return [owner.includes(60001), owner.some((id) => id >= 5 && id <= 8)]
    })
    expect(pixels).toEqual([true, true])
    const canvas = page.locator('canvas').first()
    const yaw = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].yaw())
    const touch = (type: string, clientX: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
    async function drag() {
      await touch('pointerdown', 80)
      await touch('pointermove', 150)
      await touch('pointerup', 150)
      await expect.poll(yaw).not.toBe(0)
    }
    await drag()
    await page.keyboard.press('KeyC')
    await expect.poll(yaw).toBe(0)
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
    await resume(page)
    const button = page.getByRole('button', { name: 'Walk', exact: true })
    const position = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].position())
    const crossing = page.evaluate(async () => {
      const { position: feet } = (globalThis as Browser)['__automata3D']
      const samples = []
      while (feet().x < 11.1) {
        // Sample consecutive rendered frames, including the portal crossings.
        // oxlint-disable-next-line no-await-in-loop
        await new Promise(requestAnimationFrame)
        samples.push(feet())
      }
      return samples
    })
    await button.tap()
    const samples = await crossing
    const quay = samples.filter(({ x }) => x > 7 && x < 10.4)
    expect(quay.length).toBeGreaterThan(1)
    for (const { x, y, z } of quay) {
      expect(z).toBe(5)
      expect(y).toBeCloseTo((x - 7) * 0.125, 5)
    }
    for (const [index, point] of samples.entries()) {
      const previous = samples[index - 1]?.x ?? 3.5
      expect(point.x - previous).toBeGreaterThanOrEqual(0)
      expect(point.x - previous).toBeLessThan(1)
    }
    await expect(page.locator('.chip.text')).toContainText('Walk to market', { timeout: 60000 })
    expect(await position()).toMatchObject({ x: 14.5, y: 0.8 })
    // The railing on edge:pier/0 is anatomy owner 25, including both posts and top rail.
    const [railing, water] = await page.evaluate(async () => {
      const { owner } = await (globalThis as Browser)['__automata3D'].read()
      return [owner.filter((id) => id === 25).length, owner.filter((id) => id === 2000).length] as const
    })
    expect(railing).toBeGreaterThan(100)
    expect(water).toBeGreaterThan(100)
    await page.keyboard.press('KeyW')
    await expect(page.locator('.chip.text')).toContainText('Walk to pier', { timeout: 60000 })
    expect(await position()).toMatchObject({ x: 3.5, y: 0 })
    await page.evaluate(() => {
      ;(globalThis as Browser).button = 0
    })
    await expect(page.locator('.chip.text')).toContainText('Walking to pier')
    await button.tap()
    await expect(page.locator('.chip.text')).toContainText('Walking to pier')
    await page.evaluate(() => {
      ;(globalThis as Browser).button = -1
    })
    await expect.poll(async () => (await position()).x).toBeGreaterThan(3.5)
    expect(errors).toEqual([])
  })
