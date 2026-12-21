import { start, resume } from './start.ts'
import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { join } from 'node:path'
import { buildCamera, buildOrbit } from '../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    read(): Promise<Targets3D>
    camera: { yaw: number; length?: number; arm?: { value: number }; fades: Record<string, number> }
    position3D: { x: number }
  }
}
export const options = {
  browserName: 'chromium' as const,
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
}
export async function journey(name: 'camera' | 'orbit', page: Page, info: TestInfo) {
  test.setTimeout(120000)
  const folder = info.outputPath(name)
  await (name === 'camera' ? buildCamera : buildOrbit)(folder)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('http://localhost/' + name + '/**', (route) =>
    route.fulfill({
      path: join(folder, new URL(route.request().url()).pathname.slice(name.length + 2) || 'index.html'),
    }),
  )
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
  await page.goto('http://localhost/' + name + '/')
  await start(page)
  await expect
    .poll(async () => errors[0] ?? page.evaluate(() => !!(globalThis as Browser)['__automata3D']), { timeout: 30000 })
    .toBe(true)
  if (name === 'orbit')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.fades['court-2'] === 0)
  const pixels = await page.evaluate(async () => {
    const { owner } = await (globalThis as Browser)['__automata3D'].read()
    return [owner.includes(60001), owner.some((id) => id >= 2 && id <= 5)]
  })
  expect(pixels).toEqual([true, true])
  const button = page.getByRole('button', { name: 'Walk', exact: true })
  await button.tap()
  const report = await page.evaluate(async () => {
    const { camera, position3D } = (globalThis as Browser)['__automata3D']
    const faded = new Set<string>(),
      lengths = new Set<number>()
    while (position3D.x < 3.49) {
      for (const [id, weight] of Object.entries(camera.fades)) if (weight < 1) faded.add(id)
      lengths.add(camera.length ?? camera.arm!.value)
      // oxlint-disable-next-line no-await-in-loop
      await new Promise(requestAnimationFrame)
    }
    return { faded: [...faded], lengths: [...lengths] }
  })
  expect(report.lengths).toEqual([name === 'camera' ? 4 : 4.6])
  expect(report.faded).toEqual(expect.arrayContaining(['post', 'rail', 'column']))
  if (name === 'camera') {
    await page.evaluate(() => {
      ;(globalThis as Browser)['__automata3D'].camera.yaw = -90
    })
    await expect.poll(() => page.evaluate(() => (globalThis as Browser)['__automata3D'].camera.length)).toBeLessThan(3)
    await page.keyboard.press('KeyC')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.yaw === 0)
  }
  const canvas = page.locator('canvas').first()
  const yaw = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].camera.yaw)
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
  await page.keyboard.press('KeyW')
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position3D.x <= -3.5)
  await page.evaluate(() => {
    ;(globalThis as Browser).button = 0
  })
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position3D.x > -3.4)
  await page.evaluate(() => {
    ;(globalThis as Browser).button = -1
  })
  expect(errors).toEqual([])
}
