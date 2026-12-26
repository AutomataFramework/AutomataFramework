import { chromium3DLaunchOptions } from '../../../scripts/chromium-3d.ts'
import { start, testPointerLock } from './start.ts'
import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { join } from 'node:path'
import { buildCamera, buildOrbit } from '../../../scripts/preview.ts'
import type { Targets3D } from '@automataframework/3d'
type Browser = typeof globalThis & {
  button: number
  __automata3D: {
    rendererName3D(): string
    read(when?: () => boolean): Promise<Targets3D>
    camera: { yaw: number; length?: number; arm?: { value: number }; fades: Record<string, number> }
    position3D: { x: number; z: number }
  }
}
export const options = {
  browserName: 'chromium' as const,
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
}
export function padButton(page: Page, button: number) {
  return page.evaluate((value) => {
    ;(globalThis as Browser).button = value
  }, button)
}
export async function openExample(
  name: 'camera' | 'orbit',
  page: Page,
  info: TestInfo,
  backend = 'webgl2',
  search = '',
) {
  test.setTimeout(480000)
  if (backend === 'webgpu' && info.project.name === 'computer') await page.setViewportSize({ width: 640, height: 360 })
  const folder = info.outputPath(name)
  await (name === 'camera' ? buildCamera : buildOrbit)(folder)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('http://localhost/' + name + '/**', (route) =>
    route.fulfill({
      path: join(folder, new URL(route.request().url()).pathname.slice(name.length + 2) || 'index.html'),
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
  await page.goto('http://localhost/' + name + '/' + search)
  await start(page)
  await expect
    .poll(async () => errors[0] ?? page.evaluate(() => !!(globalThis as Browser)['__automata3D']), { timeout: 30000 })
    .toBe(true)
  return errors
}

export async function journey(name: 'camera' | 'orbit', page: Page, info: TestInfo, backend = 'webgl2') {
  const errors = await openExample(name, page, info, backend)
  if (name === 'orbit')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.fades['court-2'] === 0)
  const pixels = await page.evaluate(async () => {
    const { owner } = await (globalThis as Browser)['__automata3D'].read()
    return [
      owner.includes(60001),
      owner.some((id) => id >= 2 && id <= 5),
      owner.filter((id) => id >= 3000 && id < 3003).length > 60,
      (globalThis as Browser)['__automata3D'].rendererName3D(),
    ]
  })
  expect(pixels).toEqual([true, true, true, backend])
  const button = page.getByRole('button', { name: 'Walk', exact: true })
  const reach = name === 'camera' ? 4 : 4.6
  // Read on the draw that first fades each owner. GPU readback can finish several ticks later.
  const coverage = (subjects: Record<string, number[]>) =>
    page.evaluate(async (entries) => {
      const { read, camera } = (globalThis as Browser)['__automata3D']
      return Promise.all(
        Object.entries(entries).map(async ([id, owners]) => {
          let opacity = 1
          const { owner, width } = await read(() => {
            opacity = camera.fades[id] ?? 1
            return opacity > 0 && opacity < 1
          })
          const cells = new Set<number>()
          for (const [index, value] of owner.entries()) {
            if (owners.includes(value)) cells.add(((index % width) % 4) + 4 * (Math.floor(index / width) % 4))
          }
          return { id, opacity, cells: cells.size }
        }),
      )
    }, subjects)
  const check = async (samples: ReturnType<typeof coverage>) => {
    for (const { id, opacity, cells } of await samples) {
      expect(cells, id).toBeGreaterThan(0)
      expect(cells, id).toBeLessThanOrEqual(Math.round(16 * opacity))
    }
  }
  const row = {
    post: [1000],
    rail: [1001],
    'support-0.92': [1002],
    'support0.92': [1003],
    column: [1004],
    'tree-1': [2001, 3001],
  }
  const front = coverage(row)
  await button.tap()
  const walk = (leg: 'out' | 'return' | 'grove') =>
    page.evaluate(async (route) => {
      const { camera, position3D } = (globalThis as Browser)['__automata3D']
      const faded = new Set<string>(),
        lengths = new Set<number>()
      while (route === 'return' ? position3D.x > -3.5 : position3D.x < 3.49) {
        for (const [id, weight] of Object.entries(camera.fades)) if (weight < 1) faded.add(id)
        if (route === 'grove' && position3D.x > 0.5) camera.yaw = -90
        else lengths.add(camera.length ?? camera.arm!.value)
        // oxlint-disable-next-line no-await-in-loop
        await new Promise(requestAnimationFrame)
      }
      return { faded: [...faded], lengths: [...lengths] }
    }, leg)
  const report = await walk('out')
  expect(report.lengths).toEqual([reach])
  expect(report.faded).toEqual(expect.arrayContaining(Object.keys(row)))
  await check(front)
  await page.waitForFunction(() =>
    Object.keys((globalThis as Browser)['__automata3D'].camera.fades).every(
      (id) => id === 'court-2' || id === 'gallery-0',
    ),
  )
  await dragCamera(page, 70)
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.yaw !== 0)
  await page.keyboard.press('KeyC')
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.yaw === 0)
  await testPointerLock(page)
  await page.keyboard.press('KeyW')
  expect((await walk('return')).faded).toEqual(expect.arrayContaining(['tree-1', 'column', 'rail', 'post']))
  // Exercise the compact layout on the longer gamepad walk after the desktop controls and front row.
  if (backend === 'webgl2' && info.project.name === 'computer') await page.setViewportSize({ width: 640, height: 360 })
  // Start the pad walk behind the second row so both background trees cross the sight line.
  await page.evaluate(() => {
    Object.assign((globalThis as Browser)['__automata3D'].position3D, { x: -6.9, z: -4.65 })
  })
  await page.waitForFunction(() => !Object.keys((globalThis as Browser)['__automata3D'].camera.fades).length)
  const grove = { 'tree-0': [2000, 3000], 'tree-2': [2002, 3002] }
  const back = coverage(grove)
  await padButton(page, 0)
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position3D.x > -6.85)
  await padButton(page, -1)
  const trees = await walk('grove')
  expect(trees.faded).toEqual(expect.arrayContaining(Object.keys(grove)))
  expect(trees.lengths).toEqual([reach])
  await check(back)
  // The last part of the same walk takes the spring arm into the east wall.
  const length = () =>
    page.evaluate(() => {
      const { camera } = (globalThis as Browser)['__automata3D']
      return camera.length ?? camera.arm!.value
    })
  await expect.poll(length, { timeout: 15000 }).toBeLessThan(reach)
  await page.waitForFunction(() => !Object.keys((globalThis as Browser)['__automata3D'].camera.fades).length)
  // Let the arm extend clear of the east wall before turning through the partition.
  // Otherwise the sweep starts fading it while it is still behind the near plane.
  await page.evaluate(
    (yaw) => {
      const { position3D, camera } = (globalThis as Browser)['__automata3D']
      position3D.z = 0
      camera.yaw = yaw
    },
    name === 'orbit' ? 90 : 0,
  )
  await expect.poll(length, { timeout: 30000 }).toBeCloseTo(reach, 3)
  if (name === 'orbit') {
    const partition = coverage({ 'gallery-0': [7, 9] })
    await page.evaluate(() => {
      ;(globalThis as Browser)['__automata3D'].camera.yaw = 0
    })
    await check(partition)
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].camera.fades['gallery-0'] === 0)
    await page.evaluate(() => {
      ;(globalThis as Browser)['__automata3D'].camera.yaw = 90
    })
    await page.waitForFunction(() => !Object.keys((globalThis as Browser)['__automata3D'].camera.fades).length)
  }
  expect(errors).toEqual([])
}

export async function dragCamera(page: Page, x: number, y = 0) {
  const canvas = page.locator('canvas').first()
  await canvas.evaluate(
    (target, [across, down]) => {
      const { left, top, width, height } = target.getBoundingClientRect()
      for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
        const clientX = left + width * 0.5 + (type === 'pointerdown' ? 0 : across)
        const clientY = top + height * 0.4 + (type === 'pointerdown' ? 0 : down)
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: 'touch',
            pointerId: 5,
            clientX,
            clientY,
          }),
        )
      }
    },
    [x, y] as const,
  )
}
