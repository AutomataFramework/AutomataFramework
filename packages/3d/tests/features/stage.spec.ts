import { test, expect } from '@playwright/test'
import { open } from './page.ts'
test('3D-10 neither backend available', async ({ page }) => {
  await open(page, 'none')
  await page.evaluate(() => window.blockout.start().catch(() => undefined))
  await expect(page.locator('body')).toHaveText(
    'This game needs 3D graphics. Try another browser or turn on hardware acceleration.',
  )
})
test('3D-12 and 3D-13 the lens keeps its edges and each game has its own camera', async ({ page }) => {
  await open(page, 'webgl2')
  const result = await page.evaluate(async () => {
    const first = await window.blockout.start()
    const centre = { x: 0, y: 1, z: 0 }
    const edge = { ...centre, x: (Math.sqrt(109) * Math.tan((25 * Math.PI) / 180) * 320) / 180 }
    const second = await window.blockout.start(3)
    const sizes = [
      [innerWidth, innerHeight],
      [innerHeight, innerWidth],
      [720, 180],
    ] as const
    const views = sizes.map(([width, height]) => {
      first.fit(width, height)
      first.drawNow()
      return {
        edge: first.project3D(edge).x,
        view: first.view().view,
        width: first.canvas.clientWidth,
        expected: width,
      }
    })
    return {
      views,
      first: first.project3D(centre).x,
      second: second.project3D(centre).x,
      secondWidth: (await second.readTargets3D()).width,
      firstWidth: (await first.readTargets3D()).width,
    }
  })
  for (const view of result.views) {
    expect(view.edge).toBeCloseTo(320, 3)
    expect(view.width).toBe(view.expected)
  }
  expect(result.views[2]?.view).toMatchObject({ left: -200, right: 520 })
  expect(result.first).toBeCloseTo(160)
  expect(result.second).toBeLessThan(160)
  expect(result.secondWidth).toBe(320)
  expect(result.firstWidth).toBe(720)
})

test('a refused device leaves the canvas available for WebGL2', async ({ page }) => {
  await open(page, 'webgpu')
  const result = await page.evaluate(async () => {
    let requested: string[] | undefined
    Object.defineProperty(navigator, 'gpu', {
      value: {
        requestAdapter: async () => ({
          features: new Set(['timestamp-query', 'shader-f16']),
          requestDevice: async ({ requiredFeatures }: GPUDeviceDescriptor) => {
            requested = Array.from(requiredFeatures ?? [])
            throw new Error('No device')
          },
        }),
      },
    })
    const stage = await window.blockout.start()
    stage.fit(640, 360, { left: 20, top: 40, width: 480, height: 270 })
    stage.setUncoveredArea({ left: 20, top: 40, width: 480, height: 270 })
    stage.drawNow()
    const point = stage.toPage({ x: 160, y: 90 })
    return {
      requested,
      name: stage.rendererName(),
      qualities: stage.looks?.qualities(),
      lowered: stage.looks?.lowered?.() ?? [],
      captures: !!stage.capture,
      seen: stage.visibleArea(),
      point,
      back: stage.pointAt(point.x, point.y),
      uncovered: stage.view().uncovered,
      calls: stage.stats().calls,
    }
  })
  expect(result).toEqual({
    requested: ['timestamp-query', 'shader-f16'],
    name: 'webgl2',
    qualities: ['low', 'medium', 'high', 'ultra'],
    lowered: [],
    captures: false,
    seen: { left: 20, top: 40, width: 480, height: 270 },
    point: { x: 260, y: 175, visible: true },
    back: [160, 90],
    uncovered: { left: 0, top: 0, right: 320, bottom: 180 },
    calls: { box: 3, plane: 1, capsule: 1 },
  })
})
