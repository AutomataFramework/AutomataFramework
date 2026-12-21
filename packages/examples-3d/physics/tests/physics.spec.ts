import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import type { Targets3D } from '@automataframework/3d'
import { buildPhysics } from '../../../../scripts/preview.ts'

type Browser = typeof globalThis & {
  button: number
  __automata: { state(): { tick: number; game: { bodies: number; yaw: number } }; screen(): string }
  __automata3D: { read(): Promise<Targets3D>; renderer(): string; memory(): number; release(): void }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
function sample(page: Page) {
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    const { owner, width, height } = await (globalThis as Browser)['__automata3D'].read()
    const canvas = document.querySelector('canvas')!.getBoundingClientRect()
    const controls = [...document.querySelectorAll('button')].map((button) => button.getBoundingClientRect())
    let overlap = 0
    const rows = [60001, 60002].map((id) => {
      let count = 0,
        total = 0
      for (const [index, value] of owner.entries()) {
        if (value !== id) continue
        const row = Math.floor(index / width)
        total += row
        count++
      }
      if (!count) throw Error('Missing cargo ' + id)
      return total / count
    })
    for (const [index, value] of owner.entries()) {
      if (value < 60001 || value > 60010) continue
      const x = canvas.left + (((index % width) + 0.5) * canvas.width) / width
      const y = canvas.top + ((Math.floor(index / width) + 0.5) * canvas.height) / height
      if (controls.some((r) => r.left <= x && x <= r.right && r.top <= y && y <= r.bottom)) overlap++
    }
    return { rows, overlap, wall: owner.some((v) => v > 0 && v < 1000) }
  })
}
for (const backend of ['webgl2', 'webgpu'])
  test('Cargo drop ' + backend, async ({ page }, info) => {
    test.setTimeout(240000)
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('physics')
    await buildPhysics(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || /validation error|invalid shader/i.test(message.text()))
        errors.push(message.text())
    })
    await page.route('http://localhost/physics/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(9) || 'index.html') }),
    )
    await page.addInitScript((name) => {
      if (name === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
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
    }, backend)
    if (info.project.name === 'computer') await page.setViewportSize({ width: 640, height: 360 })
    await page.goto('http://localhost/physics/')
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    await button(/^(Tap|Click) to try$/).tap()
    await button('Settings').tap()
    await button(/Back/).tap()
    await button('Start').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].screen() === 'play')
    // The shell enters play before the resized render targets receive their first frame.
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().tick > 0)
    const first = await sample(page)
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].renderer())).toBe(backend)
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().tick >= 150)
    const settled = await sample(page)
    expect(first.wall && settled.wall).toBe(true)
    for (const [i, row] of first.rows.entries()) expect(settled.rows[i]!).toBeGreaterThan(row + 10)
    expect(first.overlap + settled.overlap).toBe(0)
    const count = (n: number) =>
      page.waitForFunction((expected) => (globalThis as Browser)['__automata'].state().game.bodies === expected, n)
    const status = (value: string) => expect(page.getByRole('group', { name: 'Last: ' + value })).toBeVisible()
    const bodies = page.locator('.hud .top-left .words-chip')
    await expect(bodies).toHaveText('Bodies: 6')
    await status('Restarted')
    await button('Drop').tap()
    await count(7)
    await status('Dropped')
    await button('Drop').tap()
    await button('Drop').tap()
    await button('Drop').tap()
    await count(10)
    await expect(bodies).toHaveText('Bodies: 10')
    await expect(bodies).toHaveAccessibleName('Bodies: 10')
    await status('Dock full')
    await button('Reset').tap()
    await count(6)
    await status('Restarted')
    await page.keyboard.press('Space')
    await count(7)
    await page.keyboard.press('r')
    await count(6)
    const pad = (index: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, index)
    await pad(0)
    await count(7)
    await pad(1)
    await count(6)
    await pad(-1)
    const canvas = page.locator('canvas').first()
    const touch = (type: string, clientX: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 5, clientX, clientY: 150 })
    await touch('pointerdown', 80)
    await touch('pointermove', 150)
    await touch('pointerup', 150)
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw !== 0)
    await page.keyboard.press('Space')
    await count(7)
    await page.keyboard.press('KeyC')
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw === 0)
    await count(7)
    await status('Dropped')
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
    if (await button('Pause').isVisible()) await button('Pause').click()
    await button('Resume').waitFor()
    const bytes = await page.evaluate(() => {
      const stage = (globalThis as Browser)['__automata3D']
      const before = stage.memory()
      stage.release()
      return [before, stage.memory()]
    })
    expect(bytes[0]).toBeGreaterThan(0)
    expect(bytes[1]).toBe(0)
    expect(errors).toEqual([])
  })
