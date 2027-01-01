import { chooseGalleryLanguage } from '../start.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import {
  buildCamera,
  buildCapsule,
  buildLooks,
  buildModern,
  buildStarter,
  buildWorld,
} from '../../../../scripts/preview.ts'
import { options } from '../browser.ts'
import { paceFrames } from '../pace.ts'
import { shoulderShot, type ShoulderCamera } from '../../../3d/src/scene.ts'
import { projection, project } from '../../../3d/src/cameras/camera.ts'
import type { Vector3D, View } from '@automataframework/core'

type Browser = typeof globalThis & {
  __automata: {
    state(): { game: { camera: ShoulderCamera; previous: Vector3D; x: number; grounded: boolean; status: string } }
    stats(): { renderer: string }
    view(): { view: View; scale: number }
  }
  __automata3D: {
    camera: ShoulderCamera
    position3D: Vector3D
    position(): Vector3D
    yaw(): number
    pitch(): number
    stage: { hudValues(): { look?: string } }
  }
}
test.use({ ...options, deviceScaleFactor: 1 })
const builds = {
  '/camera/': buildCamera,
  '/starter-3d/': (folder: string) => buildStarter(folder, 'template-3d'),
  '/world/': buildWorld,
  '/capsule/': buildCapsule,
  '/looks/': buildLooks,
  '/modern/': buildModern,
}

async function framing(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.waitForFunction((w) => document.querySelector('canvas')?.clientWidth === w, width)
  const { camera, feet, view, scale } = await page.evaluate(() => {
    const { __automata: api, __automata3D: studio } = globalThis as Browser
    const { game } = api.state()
    return { camera: studio?.camera ?? game.camera, feet: studio?.position3D ?? game.previous, ...api.view() }
  })
  expect(camera.length).toBeCloseTo(1.35)
  const matrix = projection(shoulderShot(camera), [640, 360], view)
  const head = project(matrix, view, { ...feet, y: feet.y + 1.76 })
  const base = project(matrix, view, feet)
  const share = ((base.y - head.y) * scale) / height
  expect(((head.x - view.left) * scale) / width).toBeGreaterThan(0.2)
  expect(((head.x - view.left) * scale) / width).toBeLessThan(0.45)
  expect(share).toBeGreaterThan(width === 1280 ? 0.5 : 0.35)
  expect(share).toBeLessThan(width === 1280 ? 0.65 : 0.5)
  await test
    .info()
    .attach('frame-' + width, { body: await page.screenshot({ timeout: 120000 }), contentType: 'image/png' })
}

async function restart(page: Page) {
  const position = () =>
    page.evaluate(() => {
      const studio = (globalThis as Browser)['__automata3D']
      return studio.position3D ?? studio.position()
    })
  const yaw = () =>
    page.evaluate(() => {
      const studio = (globalThis as Browser)['__automata3D']
      return studio.camera?.yaw ?? studio.yaw()
    })
  const pitch = () =>
    page.evaluate(() => {
      const studio = (globalThis as Browser)['__automata3D']
      return studio.camera?.pitch ?? studio.pitch()
    })
  const initialPitch = await pitch()
  const initial = await position()
  await page
    .locator('canvas')
    .first()
    .evaluate((canvas) => {
      canvas.requestPointerLock = async () => {
        throw Error('Lock unavailable')
      }
    })
  await page.mouse.move(320, 155)
  await page.mouse.down()
  await page.mouse.move(405, 126, { steps: 4 })
  await page.mouse.up()
  await expect.poll(yaw).toBeGreaterThan(0)
  await expect.poll(pitch).toBeGreaterThan(initialPitch)
  await page.keyboard.press('w')
  await expect.poll(position).not.toEqual(initial)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Pause').tap()
  await button('Main menu').tap()
  if (await button('Leave').isVisible()) await button('Leave').tap()
  await button('Start').tap()
  await expect(button('Pause')).toBeVisible()
  expect(await position()).toEqual(initial)
  expect(await yaw()).toBe(0)
  expect(await pitch()).toBe(initialPitch)
}

async function drag(page: Page, x: number, y: number, pull: number) {
  const session = await page.context().newCDPSession(page)
  const stick = page.locator('.pad.stick')
  const value = () =>
    page.evaluate(() => {
      const { __automata: api, __automata3D: studio } = globalThis as Browser
      return {
        move: studio.position?.().x ?? studio.yaw?.() ?? api.state().game.x,
        style: studio.stage.hudValues().look,
      }
    })
  const initial = await value()
  const box = await page.locator('.touch').boundingBox()
  const disc = await stick.boundingBox()
  if (!box || !disc) throw new Error('Missing stick or play box')
  const expected = {
    ...disc,
    x: x - disc.width / 2,
    y: Math.min(y - disc.height / 2, box.y + box.height - disc.height),
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await expect.poll(() => stick.boundingBox(), { timeout: 60_000 }).toEqual(expected)
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + pull, y: y - 42 }] })
  await expect
    .poll(async () => ((await value()).move - initial.move) * Math.sign(pull), { timeout: 60_000 })
    .toBeGreaterThan(0)
  await expect(stick).toHaveAttribute('data-held', '')
  const held = await stick.boundingBox()
  expect(held).toEqual(expected)
  expect(held!.x).toBeGreaterThanOrEqual(box.x)
  expect(held!.y).toBeGreaterThanOrEqual(box.y)
  expect(held!.x + held!.width).toBeLessThanOrEqual(box.x + box.width)
  expect(held!.y + held!.height).toBeLessThanOrEqual(box.y + box.height)
  expect((await value()).style).toBe(initial.style)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(stick).not.toHaveAttribute('data-held', '')
  await session.detach()
}

for (const renderer of ['webgl2', 'webgpu'])
  for (const [route, build] of Object.entries(builds)) {
    test(route + ' controls on ' + renderer, async ({ page }, info) => {
      test.setTimeout(240000)
      page.setDefaultTimeout(60000)
      const folder = info.outputPath('game')
      await build(folder)
      await paceFrames(page)
      await page.route('http://localhost' + route + '**', (request) =>
        request.fulfill({
          path: join(folder, new URL(request.request().url()).pathname.slice(route.length) || 'index.html'),
        }),
      )
      if (renderer === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.setViewportSize({ width: 640, height: 360 })
      await page.goto('http://localhost' + route + '?touch')
      await page.getByRole('button', { name: /^(Tap|Click) to try$/ }).tap()
      if (route === '/modern/' || route === '/looks/') await chooseGalleryLanguage(page)
      await page.getByRole('button', { name: /^(Start|New game)$/ }).tap()
      await expect(page.locator('.pad.stick')).toBeVisible()
      await page.waitForFunction(() => window['__automata'].state().tick > 1)
      expect(await page.evaluate(() => (globalThis as Browser)['__automata'].stats().renderer)).toBe(renderer)
      if (route === '/camera/' || route === '/starter-3d/') {
        await framing(page, 1280, 720)
        await framing(page, 360, 640)
        await framing(page, 640, 360)
      }
      if (route === '/camera/' || route === '/world/') await restart(page)
      if (route === '/starter-3d/') {
        await page.keyboard.down('ArrowUp')
        await page.waitForTimeout(1000)
        await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.camera.pitch === 70)
        const camera = await page.evaluate(() => (globalThis as Browser)['__automata'].state().game.camera)
        await page.keyboard.up('ArrowUp')
        expect(shoulderShot(camera).position3D.y).toBeGreaterThanOrEqual(0.25)
        expect(camera.length).toBeLessThan(1.35)
      }
      if (route === '/capsule/') {
        await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.grounded)
        await page.keyboard.press('Space')
        await page.waitForFunction(() => {
          const { game } = (globalThis as Browser)['__automata'].state()
          return !game.grounded && game.status === 'statusJump'
        })
        const landing = await page.waitForFunction(() => {
          const { game } = (globalThis as Browser)['__automata'].state()
          return game.grounded && game.status
        })
        expect(await landing.jsonValue()).toBe('statusIdle')
        await expect(page.locator('.chip.text').first()).toContainText('Idle')
      }
      if (['/looks/', '/modern/', '/capsule/'].includes(route)) {
        await drag(page, 224, 234, 164)
        await page.setViewportSize({ width: 360, height: 640 })
        await expect.poll(() => page.locator('.touch').evaluate((e) => e.clientWidth), { timeout: 60000 }).toBe(360)
        await page.waitForFunction(() => document.querySelector('.pad.stick')?.getBoundingClientRect().width === 104)
        // Modern stops the player at 0.68 either way, so a second pull to the right can have nowhere to go.
        await drag(page, 126, 416, -100)
      }
    })
  }
