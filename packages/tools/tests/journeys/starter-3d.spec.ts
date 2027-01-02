import { automataBase } from '../../../base-figures/src/index.ts'
import { paceFrames } from '../../../examples-3d/camera/pace.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { buildStarter } from '../../../../scripts/preview.ts'

test.use({
  browserName: 'chromium',
  hasTouch: true,
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: chromium3DLaunchOptions(),
})

for (const backend of ['webgl2', 'webgpu']) {
  test(`RST-47 switch styles and reach all three goals in the 3D starter on ${backend}`, async ({ page }, info) => {
    test.setTimeout(120000)
    const folder = info.outputPath('starter-3d')
    await buildStarter(folder, 'template-3d')
    await paceFrames(page)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/starter-3d/**', (route) => {
      const file = new URL(route.request().url()).pathname.slice('/starter-3d/'.length)
      return route.fulfill({ path: join(folder, file || 'index.html') })
    })
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.goto('http://localhost/starter-3d/?look=modern&touch')
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    await button(/to try/).tap()
    await button(/New game/i).tap()
    const hud = page.locator('.words-chip')
    await expect(hud).toContainText('Modern')
    expect(await page.evaluate(() => window['__automata'].stats())).toMatchObject({ renderer: backend })
    const snapshot = () =>
      page.evaluate(() => {
        const { game, entities } = window['__automata'].state()
        return { game, entities }
      })
    const before = await snapshot()
    expect(before.entities?.filter((item) => item.rig3D)).toMatchObject([{ rig3D: { figure: automataBase[0].id } }])
    for (const key of ['look', 'tier', 'exposure', 'history']) expect(before.game).not.toHaveProperty(key)
    await button('Style').tap()
    await expect(hud).toContainText('Vintage')
    expect(await snapshot()).toEqual(before)
    // Sample the touch release before pressing the same action on the keyboard.
    const switched = await page.evaluate(() => window['__automata'].state().tick)
    await page.waitForFunction((tick) => window['__automata'].state().tick > tick, switched)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.waitForFunction(() => document.querySelector('.touch')?.clientWidth === 360)
    await page.keyboard.down('KeyL')
    await expect(hud).toContainText('Modern')
    await page.keyboard.up('KeyL')
    expect(await snapshot()).toEqual(before)
    await page.evaluate(() => {
      // Walk a twelfth of a metre per tick, changing style on the way.
      window['__automata'].feedRuns([
        [16, [{ down: [], sticks: { move: [1, 0] } }]],
        [51, [{ down: ['switch-look'], sticks: { move: [0, -1] } }]],
        [32, [{ down: [], sticks: { move: [1, 0] } }]],
        [29, [{ down: [], sticks: { move: [0, 1] } }]],
        [64, [{ down: [], sticks: { move: [-1, 0] } }]],
      ])
    })
    await page.waitForFunction(() => window['__automata'].screen() === 'win', undefined, { timeout: 60_000 })
    expect((await snapshot()).game).toMatchObject({ yard: { reached: 3 } })
    expect(errors).toEqual([])
  })
}
