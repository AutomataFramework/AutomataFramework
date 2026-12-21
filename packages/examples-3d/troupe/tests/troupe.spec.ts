import { test, expect, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { buildTroupe } from '../../../../scripts/preview.ts'
import type { Stage3D } from '@automataframework/3d'
import type { Troupe3D } from '@automataframework/characters-3d'
type Browser = typeof globalThis & {
  button: number
  __automata: { state(): { game: { scene: string; status: string; hold: boolean; yaw: number; troupe: Troupe3D } } }
  __automata3D: { stage: Stage3D; bytes(): number }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
async function visible(page: Page) {
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    const { stage } = (globalThis as Browser)['__automata3D']
    const { owner, width, height } = await stage.readTargets3D()
    const canvas = stage.canvas.getBoundingClientRect()
    const buttons = Array.from(document.querySelectorAll('button, .words-chip'), (button) =>
      button.getBoundingClientRect(),
    )
    if (!owner.some((id) => id > 0 && id < 60000)) throw Error('Missing courtyard geometry')
    const seen = new Set<number>()
    for (const [index, id] of owner.entries()) {
      if (id < 60001) continue
      seen.add(id)
      const x = canvas.left + (((index % width) + 0.5) * canvas.width) / width
      const y = canvas.top + ((Math.floor(index / width) + 0.5) * canvas.height) / height
      if (
        ((innerWidth === 640 && innerHeight === 360) || innerWidth === 360) &&
        buttons.some((rect) => x > rect.left && x < rect.right && y > rect.top && y < rect.bottom)
      )
        throw Error('Control covers actor or prop ' + id)
    }
    return [...seen]
  })
}
for (const backend of ['webgl2', 'webgpu'])
  test('Plaza troupe ' + backend, async ({ page }, info) => {
    test.setTimeout(300000)
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('troupe')
    await buildTroupe(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/troupe/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
    )
    await page.addInitScript((gl) => {
      if (gl) Object.defineProperty(navigator, 'gpu', { value: undefined })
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
    }, backend === 'webgl2')
    if (info.project.name === 'computer') await page.setViewportSize({ width: 640, height: 360 })
    await page.goto('http://localhost/troupe/')
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    await button(/^(Tap|Click) to try$/).tap()
    await button('Start').tap()
    await button('Cue').tap()
    const waitCue = () =>
      page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.status === 'tickCue')
    await waitCue()
    await expect(page.getByRole('group', { name: 'Tick: 120 · Cue' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Scene: Handoff' })).toBeVisible()
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
    expect(await visible(page)).toEqual(expect.arrayContaining([60001, 60002, 60100]))
    await button('Mute').tap()
    await button('Scene').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.scene === 'sceneEnsemble')
    await button('Cue').tap()
    await waitCue()
    const troupe = await page.evaluate(() => (globalThis as Browser)['__automata'].state().game.troupe)
    expect(troupe.actors[0]!.face.mouth).toBe(0.8)
    expect(createHash('sha256').update(JSON.stringify(troupe)).digest('hex')).toBe(
      '524f3080e581da71506bcba4ab8b3cb033cf736308f3ccb47fc997eab9da0dbe',
    )
    await button('Hold').waitFor()
    expect(await visible(page)).toEqual(
      expect.arrayContaining([60001, 60002, 60003, 60004, 60200, 60201, 60202, 60203]),
    )
    const canvas = page.locator('canvas').first()
    await canvas.evaluate((target) => {
      const bounds = target.getBoundingClientRect()
      // The floating movement stick owns the lower-left quadrant.
      const clientY = bounds.top + bounds.height * 0.35
      for (const [type, portion] of [
        ['pointerdown', 0.55],
        ['pointermove', 0.7],
        ['pointerup', 0.7],
      ] as const)
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerType: 'touch',
            pointerId: 5,
            clientX: bounds.left + bounds.width * portion,
            clientY,
          }),
        )
    })
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw !== 0)
    const pad = (index: number) =>
      page.evaluate((value) => {
        ;(globalThis as Browser).button = value
      }, index)
    await pad(11)
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw === 0)
    await pad(-1)
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw !== 0)
    await page.keyboard.up('ArrowRight')
    async function exerciseActions(scene: string, gamepad: boolean) {
      const press = async (key: string, index: number) => (gamepad ? pad(index) : page.keyboard.press(key))
      await press('v', 1)
      await page.waitForFunction((name) => (globalThis as Browser)['__automata'].state().game.scene === name, scene)
      await press('t', 2)
      await waitCue()
      await press('Space', 0)
      await page.waitForFunction(() => !(globalThis as Browser)['__automata'].state().game.hold)
      await pad(-1)
    }
    await exerciseActions('sceneHandoff', false)
    await exerciseActions('sceneEnsemble', true)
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
    await button('Settings').click()
    await button(/Back/).click()
    await button('Resume').waitFor()
    const memory = await page.evaluate(() => {
      const { stage, bytes } = (globalThis as Browser)['__automata3D']
      const before = bytes()
      stage.release()
      return [before, bytes()]
    })
    expect(memory[0]).toBeGreaterThan(0)
    expect(memory[1]).toBe(0)
    expect(errors).toEqual([])
  })
