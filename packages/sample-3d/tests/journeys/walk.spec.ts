import { bakeModel3D } from '../../../3d/src/bake.ts'
import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildSample } from '../../../../scripts/preview.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { open, padStandIn, stickPush, screenIs } from '../../../shell/tests/lib/fixture.ts'

test('G3D-8 walk the quay and look around', async ({ page }, info) => {
  const root = mkdtempSync(join(tmpdir(), 'yard-'))
  await buildSample(root, bakeModel3D)
  const server = await serve(root)
  try {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await padStandIn(page)
    await open(page, server.url + 'sample-3d/')
    await screenIs(page, 'menu')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await screenIs(page, 'play')
    const read = () =>
      page.evaluate(() => {
        const { camera } = window['__automata'].state().game as unknown as {
          camera: { yaw: number; follow3D: { x: number; z: number } }
        }
        return { yaw: camera.yaw, ...camera.follow3D }
      })
    await expect.poll(async () => (await read()).z).toBeGreaterThan(2)
    await page.waitForFunction(() => window['__automata'].state().tick > 20)
    await test.info().attach('Quay', { body: await page.screenshot({ scale: 'css' }), contentType: 'image/png' })
    const canvas = page.locator('canvas').first()
    const touch = async (type: string, x: number) =>
      canvas.dispatchEvent(type, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: 160 })
    await touch('pointerdown', 120)
    await touch('pointermove', 180)
    await touch('pointerup', 180)
    await expect.poll(async () => Math.abs((await read()).yaw)).toBeGreaterThan(2)
    await canvas.evaluate((target) => {
      for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
        target.dispatchEvent(
          new PointerEvent(type, { pointerType: 'touch', pointerId: 8, clientX: 120, clientY: 160, bubbles: true }),
        )
    })
    await expect.poll(async () => Math.abs((await read()).yaw)).toBeLessThan(0.1)
    if (info.project.name !== 'computer') {
      const stick = page.locator('button.pad.stick')
      const box = (await stick.boundingBox())!
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      const point = { x: box.x + box.width * 0.95, y: centre.y }
      const session = info.project.name === 'small-phone' ? await page.context().newCDPSession(page) : undefined
      if (session) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [centre] })
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
      } else {
        await page.mouse.move(centre.x, centre.y)
        await page.mouse.down()
        await page.mouse.move(point.x, point.y)
      }
      await expect.poll(async () => (await read()).x).toBeGreaterThan(0.3)
      if (session) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.mouse.up()
    }
    await page.keyboard.down('w')
    await expect.poll(async () => (await read()).z).toBeLessThan(2)
    await page.keyboard.up('w')
    const before = (await read()).x
    await stickPush(page, 1, 0)
    await expect.poll(async () => (await read()).x).toBeGreaterThan(before + 0.3)
    await stickPush(page, 0, 0)
    if (info.project.name === 'computer') {
      // Headless Chromium declines pointer lock. Keep the click and movement on the real canvas.
      await canvas.evaluate((target) => {
        target.requestPointerLock = async () => {
          Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: target })
          document.dispatchEvent(new Event('pointerlockchange'))
        }
      })
      await canvas.click()
      await page.waitForFunction(() => !!document.pointerLockElement)
      await page.mouse.move(600, 300, { steps: 5 })
      await expect.poll(async () => Math.abs((await read()).yaw)).toBeGreaterThan(2)
    }
    expect(errors).toEqual([])
  } finally {
    await server.close()
    rmSync(root, { recursive: true, force: true })
  }
})
