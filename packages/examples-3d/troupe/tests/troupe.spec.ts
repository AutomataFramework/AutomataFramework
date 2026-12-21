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
    const buttons = Array.from(document.querySelectorAll('button'), (button) => button.getBoundingClientRect())
    const seen = new Set<number>()
    for (const [index, id] of owner.entries()) {
      if (id < 60001) continue
      seen.add(id)
      const x = canvas.left + (((index % width) + 0.5) * canvas.width) / width
      const y = canvas.top + ((Math.floor(index / width) + 0.5) * canvas.height) / height
      if (
        innerWidth === 640 &&
        innerHeight === 360 &&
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
      page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.status === '120 · Cue')
    await waitCue()
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
    expect(await visible(page)).toEqual(expect.arrayContaining([60001, 60002, 60100]))
    await button('Mute').tap()
    await button('Scene').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.scene === 'Ensemble')
    await button('Cue').tap()
    await waitCue()
    const troupe = await page.evaluate(() => (globalThis as Browser)['__automata'].state().game.troupe)
    expect(troupe.actors[0]!.face.mouth).toBe(0.8)
    expect(createHash('sha256').update(JSON.stringify(troupe)).digest('hex')).toBe(
      '795593f5c007b28ee96847443aefc467148110978a1f40e392bf74c16f03fd91',
    )
    await button('Hold').waitFor()
    expect(await visible(page)).toEqual(expect.arrayContaining([60001, 60002, 60003, 60004, 60200]))
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw !== 0)
    await page.keyboard.up('ArrowRight')
    await page.evaluate(() => {
      ;(globalThis as Browser).button = 11
    })
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw === 0)
    await page.evaluate(() => {
      ;(globalThis as Browser).button = -1
    })
    await button('Pause').tap()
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
