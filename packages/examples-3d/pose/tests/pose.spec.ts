import { start, resume } from '../../camera/start.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { buildPose, buildCapsule } from '../../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
import type { MotionFeet3D, MotionIntent3D } from '@automataframework/characters-3d'
type Browser = typeof globalThis & {
  __automata: {
    state(): { entities: { motion3D: { intent: MotionIntent3D; feet: MotionFeet3D } }[] }
  }
  button: number
  __automata3D: {
    read(): Promise<Targets3D>
    rendererName3D(): string
    yaw(): number
    action(): string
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
for (const [route, backend] of [
  ['/pose/', 'webgl2'],
  ['/pose/', 'webgpu'],
  ['/capsule/', 'webgl2'],
] as const)
  test('RST-67 and RST-68 walk and act on ' + route + ' ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('course')
    await (route === '/pose/' ? buildPose : buildCapsule)(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost' + route + '**', (request) =>
      request.fulfill({
        path: join(folder, new URL(request.request().url()).pathname.slice(route.length) || 'index.html'),
      }),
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
    await page.goto('http://localhost' + route + '?touch')
    await start(page)
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    const pixels = await page.evaluate(async () => {
      const { owner } = await (globalThis as Browser)['__automata3D'].read()
      return [owner.includes(60001), owner.some((id) => id >= 7 && id <= 30)]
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
    // Headless Chromium can deny the native request. Only simulate the resulting state after a real denial.
    await canvas.evaluate((target) => {
      function change(locked: boolean) {
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: locked ? target : null })
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      document.addEventListener(
        'pointerlockerror',
        () => {
          document.exitPointerLock = () => change(false)
          change(true)
        },
        { once: true },
      )
    })
    await canvas.click()
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
    await resume(page)

    if (route === '/pose/') {
      await page.getByRole('button', { name: 'Wave', exact: true }).tap()
      const wave = await page.waitForFunction(() => {
        const motion = (globalThis as Browser)['__automata'].state().entities[0]!.motion3D
        const cue = motion.intent.action
        if (cue?.kind === 'wave' && cue.progress > 0.4 && !motion.feet.face.blink) return motion
      })
      const { intent, feet } = (await wave.jsonValue())!
      expect(intent.right.spread).toBeGreaterThan(0)
      expect(intent.right.fingers).toBeUndefined()
      expect(feet.face.lids).toEqual({ left: 1, right: 0 })
      expect(feet.face.browLift).toEqual({ left: -0.3, right: 0.9 })
      expect(feet.face.eyeGaze.x).toBeLessThan(0)
      expect(feet.face.eyeGaze.x).toBeCloseTo(feet.face.gaze.x * 0.45)
      await info.attach('wave', { body: await page.screenshot(), contentType: 'image/png' })
      await page.waitForFunction(() => !(globalThis as Browser)['__automata3D'].action())
      await page.getByRole('button', { name: 'Gait' }).tap()
      await expect(page.locator('.chip.text')).toContainText('Run')
      await page.keyboard.press('KeyG')
      await expect(page.locator('.chip.text')).toContainText('Crouch')
      await page.keyboard.press('KeyG')
      await expect(page.locator('.chip.text')).toContainText('Walk')
    }
    const action = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].action())
    const expected = route === '/pose/' ? 'reach' : 'jump'
    await page.getByRole('button', { name: route === '/pose/' ? 'Reach' : 'Jump', exact: true }).tap()
    await expect.poll(action).toBe(expected)
    await expect.poll(action, { timeout: 20000 }).toBe('')
    await page.keyboard.press('Space')
    await expect.poll(action).toBe(expected)
    await expect.poll(action, { timeout: 20000 }).toBe('')
    await page.evaluate(() => {
      ;(globalThis as Browser).button = 0
    })
    await expect.poll(action).toBe(expected)
    await page.evaluate(() => {
      ;(globalThis as Browser).button = -1
    })
    await page.keyboard.down('KeyD')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().x > 10.3, undefined, {
      timeout: 90000,
    })
    await page.keyboard.up('KeyD')
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].position().y)).toBeGreaterThan(0.5)
    await drag()
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Pause').tap()
    await button('Main menu').tap()
    if (await button('Leave').isVisible()) await button('Leave').tap()
    await button('Start').tap()
    await expect(button('Pause')).toBeVisible()
    await expect.poll(yaw).toBe(0)
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].position().x)).toBeCloseTo(3)
    expect(errors).toEqual([])
  })

test('Pose keeps the left and right arrows on one row in the action half', async ({ page }, info) => {
  test.setTimeout(120000)
  const folder = info.outputPath('pose')
  await buildPose(folder)
  await page.route('http://localhost/pose/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(6) || 'index.html') }),
  )
  await page.goto('http://localhost/pose/?touch')
  await start(page)
  const buttons = page.locator('button.pad.button')
  await expect(buttons).toHaveCount(6)
  async function check(width: number, height: number) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => page.locator('.touch').evaluate((node) => node.clientWidth)).toBe(width)
    await expect
      .poll(async () =>
        buttons.evaluateAll((nodes) => {
          const boxes = nodes.map((node) => node.getBoundingClientRect())
          const leftArrowBox = boxes[nodes.findIndex((node) => node.ariaLabel === '←')]!
          const rightArrowBox = boxes[nodes.findIndex((node) => node.ariaLabel === '→')]!
          return {
            leftFirst: leftArrowBox.x < rightArrowBox.x,
            sameRow: leftArrowBox.y === rightArrowBox.y,
            clear: boxes.every(
              (box, index) =>
                box.left > innerWidth / 2 &&
                box.right <= innerWidth &&
                boxes
                  .slice(index + 1)
                  .every(
                    (other) =>
                      Math.hypot(
                        box.x + box.width / 2 - other.x - other.width / 2,
                        box.y + box.height / 2 - other.y - other.height / 2,
                      ) >=
                      (box.width + other.width) / 2,
                  ),
            ),
          }
        }),
      )
      .toEqual({ leftFirst: true, sameRow: true, clear: true })
  }
  await check(1280, 720)
  await check(640, 360)
  await check(360, 640)
  await check(320, 568)
})
