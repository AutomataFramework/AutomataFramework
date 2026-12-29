import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { start, resume } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildProps } from '../../../../scripts/preview.ts'
import type { Targets } from '@automataframework/3d'

type Browser = typeof globalThis & {
  button: number
  __automata3D: { read(when?: () => boolean): Promise<Targets>; yaw(): number; rendererName3D(): string }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-67, RST-68 explore the quay crate on ' + backend, async ({ page }, info) => {
    test.setTimeout(360000)
    const folder = info.outputPath('props')
    await buildProps(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/props/**', (route) =>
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
    const open = async (query: string) => {
      await page.goto('http://localhost/props/' + (query ? query + '&touch' : '?touch'))
      await start(page)
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    }
    await open('')
    const buttons = page.locator('.touch .pad')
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
    for (const box of await buttons.evaluateAll((nodes) =>
      nodes.map((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]),
    ))
      expect(Math.min(...box)).toBeGreaterThanOrEqual(44)
    const day = await sample()
    expect(Math.min(day.left, day.right, day.wall)).toBeGreaterThan(500)
    // The game consumes queued keys and polls the gamepad on animation frames.
    const frame = () => page.evaluate(() => new Promise(requestAnimationFrame))
    const header = page.getByRole('group', { name: /^Crate: / })
    const collision = page.getByRole('group', { name: /^Box: / })
    await expect(header).toContainText('Close · 1,152 of 4,000 triangles')
    await page.getByRole('button', { name: 'LOD', exact: true }).tap()
    await expect(header).toContainText('Middle · 1,000 of 1,000 triangles')
    const middle = await sample()
    expect(middle.right).toBeGreaterThan(500)
    await page.keyboard.press('KeyD')
    await frame()
    await expect(header).toContainText('Far · 1,000 of 1,000 triangles')
    const far = await sample()
    expect(far.right).toBeGreaterThan(500)
    expect(far.right).toBeLessThan(middle.right)
    await page.getByRole('button', { name: 'LOD', exact: true }).tap()
    await expect(header).toContainText('Close')
    await page.getByRole('button', { name: 'Box', exact: true }).tap()
    await expect(collision).toContainText('On')
    expect((await sample()).value).not.toBe(day.value)
    const canvas = page.locator('canvas').first()
    await page.keyboard.down('ArrowRight')
    const sweep = await page.evaluate(async () => {
      const { yaw, read } = (globalThis as Browser)['__automata3D']
      // Read the first frame to cross each 15-degree mark, including the return to the starting view.
      let previous = 0
      let swept = 0
      function reached(angle: number) {
        const current = yaw()
        const delta = current - previous
        swept += delta < -Math.PI ? delta + 2 * Math.PI : delta
        previous = current
        return swept >= angle
      }
      return Promise.all(
        Array.from({ length: 24 }, async (_, index) => {
          const angle = ((index + 1) * Math.PI) / 12
          const { owner } = await read(() => reached(angle))
          return owner.includes(60002)
        }),
      )
    })
    expect(sweep).toEqual(Array(24).fill(true))
    await page.keyboard.up('ArrowRight')
    await page.getByRole('button', { name: 'Center', exact: true }).tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() === 0)
    const pad = (button: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, button)
    await page.keyboard.press('KeyA')
    await frame()
    await expect(collision).toContainText('Off')
    // Both bindings drive the same action. Sample the key release before the next press.
    await frame()
    await pad(2)
    await frame()
    await expect(header).toContainText('Middle')
    await pad(-1)
    await frame()
    await pad(0)
    await frame()
    await expect(collision).toContainText('On')
    await pad(-1)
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
    await pad(11)
    await expect.poll(yaw).toBe(0)
    await pad(-1)
    await drag()
    await canvas.evaluate((target) => {
      for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
        target.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 6, clientX: 160, clientY: 200 }),
        )
    })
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
    expect(errors).toEqual([])
  })
}
