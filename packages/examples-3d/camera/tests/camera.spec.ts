import { expect, test as base } from '@playwright/test'
import type { CameraPose } from '@automataframework/3d/scene'
import { dragCamera, journey, openExample, options, padButton } from '../browser.ts'
const test = base.extend(options)
test.describe('wide arm sweeps behind both rows of occluders', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (location.pathname === '/camera/') history.replaceState(null, '', '?shoulder=wide')
    })
  })
  test('RST-13, RST-34, RST-67, RST-68 walk past props in camera', async ({ page }, info) =>
    journey('camera', page, info))
  test('RST-13, RST-34 walk past trees on WebGPU in camera', async ({ page }, info) =>
    journey('camera', page, info, 'webgpu'))
})
test('RST-99: camera hides unbound hints but keeps Drag in Controls', async ({ page }, info) => {
  const errors = await openExample('camera', page, info)
  const banner = page.locator('.automata-controls-banner')
  const line = banner.locator('.slide[aria-current=true] .line')
  async function check(slide: string) {
    await expect(banner).toHaveAttribute('data-slide', slide)
    await expect(line).toContainText('Walk')
    await expect(line).not.toContainText(/Drag|–/)
  }
  await page.keyboard.press('Shift')
  await check('desk')
  await padButton(page, 11)
  await check('pad')
  await padButton(page, -1)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings', exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Controls', exact: true }).press('Enter')
  const drag = page.locator('.bind').filter({ hasText: 'Drag' })
  await expect(drag.locator('.key')).toHaveText('–')
  expect(errors).toEqual([])
})

type FollowGallery = typeof globalThis & {
  __automata3D: {
    camera: CameraPose & { fades: Record<string, number> }
    position3D: { x: number }
    rendererName3D(): string
  }
}
const follow = base.extend({
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? options.launchOptions : {}),
})
follow('A-26b follow rig fades the timber post and shortens the arm at the west wall', async ({ page }, info) => {
  const backend = info.project.name === 'computer' ? 'webgpu' : 'webgl2'
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  const errors = await openExample('camera', page, info, backend, '?rig=follow')
  expect(await page.evaluate(() => (globalThis as FollowGallery)['__automata3D'].rendererName3D())).toBe(backend)
  const shot = () => page.evaluate(() => (globalThis as FollowGallery)['__automata3D'].camera)
  const opacity = async () => (await shot()).fades.post ?? 1
  expect(await opacity()).toBe(1)
  await dragCamera(page, -108)
  await expect.poll(async () => (await shot()).yaw, { timeout: 30000 }).toBeCloseTo(-43.2, 0)
  await expect.poll(opacity, { timeout: 15000 }).toBeLessThan(1)
  await dragCamera(page, 333, -50)
  await expect.poll(async () => (await shot()).yaw, { timeout: 30000 }).toBeCloseTo(90, 0)
  await expect.poll(opacity, { timeout: 30000 }).toBe(1)
  const wall = await shot()
  expect(wall.pitch).toBeCloseTo(12, 0)
  expect(wall.position3D.y).toBeGreaterThan(0.25)
  expect(wall.target3D.x - wall.position3D.x).toBeLessThan(4.5)
  expect(wall.position3D.x).toBeLessThan(-6)

  await page.keyboard.press('KeyC')
  await expect.poll(async () => (await shot()).yaw, { timeout: 30000 }).toBeCloseTo(0, 0)
  await page.keyboard.press('KeyW')
  await page.waitForFunction(() => {
    const { camera, position3D } = (globalThis as FollowGallery)['__automata3D']
    return position3D.x > -2.5 && position3D.x < -1.5 && (camera.fades.post ?? 1) < 1
  })
  await page.waitForFunction(() => (globalThis as FollowGallery)['__automata3D'].position3D.x > -1)
  await expect.poll(opacity, { timeout: 30000 }).toBe(1)
  expect([...errors, ...consoleErrors]).toEqual([])
})

type FirstPersonGallery = typeof globalThis & {
  __automata: { state(): { entities: { pose3D?: { root: number[] } }[] } }
  __automata3D: { camera: { yaw: number } }
}

follow('first person turns the Watchman and walks along the view', async ({ page }, info) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  const errors = await openExample('camera', page, info, 'webgl2', '?rig=firstPerson')
  const view = () =>
    page.evaluate(() => {
      const host = globalThis as FirstPersonGallery
      const root = host['__automata'].state().entities.find((entity) => entity.pose3D)!.pose3D!.root
      return {
        yaw: host['__automata3D'].camera.yaw,
        forwardX: root[8]!,
        forwardZ: root[10]!,
        x: root[12]!,
        z: root[14]!,
      }
    })
  await expect.poll(async () => (await view()).forwardZ).toBeCloseTo(-1)
  await dragCamera(page, 225)
  await expect.poll(async () => (await view()).yaw, { timeout: 30000 }).toBeCloseTo(90, 0)
  const turned = await view()
  const radians = (turned.yaw * Math.PI) / 180
  expect(turned.forwardX).toBeCloseTo(Math.sin(radians))
  expect(turned.forwardZ).toBeCloseTo(-Math.cos(radians))
  await page.keyboard.down('KeyW')
  await expect.poll(async () => (await view()).x, { timeout: 30000 }).toBeGreaterThan(turned.x + 0.35)
  await page.keyboard.up('KeyW')
  expect((await view()).z).toBeCloseTo(turned.z)
  expect([...errors, ...consoleErrors]).toEqual([])
})
