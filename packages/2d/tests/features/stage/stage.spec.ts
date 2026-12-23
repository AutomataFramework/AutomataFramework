// Step 10c criterion 2 (and 3's "never made when the game grows both ways"): the stage shows a game through `viewOf`.
// A 320 by 180 game on its own stage, in a box the test sizes; draws read back in the same task as the frame.
import { expect, test } from '@playwright/test'
import { openTwoDPage } from '../../lib/browser-page.ts'

declare global {
  interface Window {
    stage: {
      fit(width: number, height: number, keep?: { left: number; top: number; width: number; height: number }): void
      setUncoveredArea(box?: { left: number; top: number; width: number; height: number }): void
      toPage: import('@automataframework/core').Stage['toPage']
      pointAt(x: number, y: number): [number, number]
      view(): { scale: number; canvas: { left: number; top: number; width: number; height: number } }
      canvas: HTMLCanvasElement
      visibleArea(): { left: number; top: number; width: number; height: number }
    }
    /** Draws a frame: a red square at 0, 0 of the game, 10 px each way, on black; returns the RGB at `x`, `y` of the
     * canvas as it is shown (its CSS pixels). */
    frame(x: number, y: number): [number, number, number]
    /** The view and size the game is told. */
    told(): { view: unknown; size: unknown }
    clearView(): unknown
    resizes: number
  }
}

async function openStage(page: import('@playwright/test').Page, grows?: string, pixelArt = false): Promise<void> {
  await openTwoDPage(page)
  await page.evaluate(
    async ({ growsWay, smallSteps }) => {
      const core = await import(`${'@automataframework/core'}`)
      const [stageFile, renderer, shapes] = await Promise.all([
        import(`${'/src/stage/stage.ts'}`),
        import(`${'/src/renderer/renderer.ts'}`),
        import(`${'/src/draw/shapes.ts'}`),
      ])
      const box = document.createElement('div')
      box.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:clip;background:#000'
      document.body.replaceChildren(box)
      const manifest = {
        format: 1,
        id: 'stage',
        name: 'Stage',
        size: [320, 180],
        ...(growsWay ? { grows: growsWay } : {}),
        languages: ['en'],
        start: 'play',
        content: [],
        assets: [],
      }
      const { plan, content } = await core
        .createEngine()
        .add(stageFile.module2D({ pixelArt: smallSteps }))
        .systems({
          onPrepare: [
            () => {
              renderer.clear2D(device, '#000000')
              shapes.drawRect2D(device, 0, 0, 10, 10, '#ff0000')
            },
          ],
        })
        .build()
      const simulation = core.createSimulation(plan, content, { players: 1, seed: 1 })
      let delivered: import('@automataframework/core').Stage | undefined
      const device = await core.openRenderer(plan, {
        manifest,
        parent: box,
        setStage(stage: import('@automataframework/core').Stage) {
          delivered = stage
        },
      })
      const stage = device.shared(renderer.stage2D)
      if (delivered !== stage || stage.kind !== '2d') throw Error('The host must receive the renderer’s own 2D stage.')
      const fit = stage.fit
      stage.fit = (width: number, height: number, keep?: unknown) => {
        box.style.width = `${width}px`
        box.style.height = `${height}px`
        fit(width, height, keep)
      }
      window.stage = stage
      window.clearView = () => renderer.uncoveredView2D(device)
      window.told = () => ({ view: renderer.view2D(device), size: renderer.screenSize(device) })
      window.frame = (x: number, y: number) => {
        core.drawFrame(simulation, device)
        const shown = stage.canvas.getBoundingClientRect()
        const copy = Object.assign(document.createElement('canvas'), { width: shown.width, height: shown.height })
        const g = copy.getContext('2d') as CanvasRenderingContext2D
        g.drawImage(stage.canvas, 0, 0, shown.width, shown.height)
        return Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3)) as [number, number, number]
      }
      window.resizes = 0
      new MutationObserver((records) => (window.resizes += records.length)).observe(stage.canvas, {
        attributes: true,
        attributeFilter: ['width', 'height'],
      })
    },
    { growsWay: grows, smallSteps: pixelArt },
  )
}

const box = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const at = window.stage.canvas.getBoundingClientRect()
    return [at.left, at.top, at.width, at.height]
  })

test('upright, a game that grows covers the box, sees more above and below, and still draws 0, 0 where it was', async ({
  page,
}) => {
  await openStage(page)
  await page.evaluate(() => window.stage.fit(360, 640))
  expect(await box(page)).toEqual([0, 0, 360, 640])
  expect(await page.evaluate(() => window.told())).toEqual({
    view: { left: 0, top: -195, right: 320, bottom: 375 },
    size: [320, 180],
  })
  // The part always seen starts 218.75 px down: the red square is there, and above it is the game's own background.
  expect(await page.evaluate(() => window.frame(4, 223))).toEqual([255, 0, 0])
  expect(await page.evaluate(() => window.frame(4, 214))).toEqual([0, 0, 0])
})

test('page projection keeps the rounded view corner and the embedded game offset', async ({ page }) => {
  await openStage(page)
  const projected = await page.evaluate(() => {
    const stage = window.stage
    Object.assign(stage.canvas.parentElement!.style, { left: '21px', top: '36px' })
    stage.fit(360, 640)
    return stage.toPage({ x: 4, y: -2 })
  })
  expect(projected).toEqual({ x: 21 + 4 * 1.125, y: 36 + 193 * 1.125, visible: true })
})

test('a point outside the part always seen is a game pixel too, under 0 or past the size', async ({ page }) => {
  await openStage(page)
  await page.evaluate(() => window.stage.fit(360, 640))
  const [top, middle, bottom] = await page.evaluate(() => [
    window.stage.pointAt(0, 0),
    window.stage.pointAt(180, 218.75),
    window.stage.pointAt(360, 640),
  ])
  expect(top?.[0]).toBeCloseTo(0, 3)
  expect(top?.[1]).toBeCloseTo(-218.75 / 1.125, 3)
  expect(middle?.[0]).toBeCloseTo(160, 3)
  expect(middle?.[1]).toBeCloseTo(0, 3)
  expect(bottom?.[1]).toBeCloseTo(180 + 218.75 / 1.125, 3)
})

test('the part always seen sits in the middle of keep, and a game that grows both ways makes no second canvas', async ({
  page,
}) => {
  await openStage(page)
  await page.evaluate(() => window.stage.fit(780, 360, { left: 47, top: 0, width: 686, height: 339 }))
  expect(await box(page)).toEqual([0, 0, 780, 360])
  const scale = 339 / 180
  const left = 47 + (686 - 320 * scale) / 2
  expect(await page.evaluate(() => window.stage.view().scale)).toBeCloseTo(scale, 6)
  expect(await page.evaluate(({ x }) => window.frame(x, 4), { x: Math.ceil(left) + 2 })).toEqual([255, 0, 0])
  // The box holds the stage's canvas alone: no fill was made, since the game grows both ways.
  expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBe(1)
})

test('the renderer is not resized on 60 frames in a box that does not change', async ({ page }) => {
  await openStage(page)
  await page.evaluate(() => window.stage.fit(360, 640))
  await page.evaluate(() => (window.resizes = 0))
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let frames = 0
        const next = () => {
          window.stage.fit(360, 640)
          window.frame(0, 0)
          frames += 1
          if (frames < 60) requestAnimationFrame(next)
          else done()
        }
        requestAnimationFrame(next)
      }),
  )
  expect(await page.evaluate(() => window.resizes)).toBe(0)
  await page.evaluate(() => window.stage.fit(640, 360))
  expect(await page.evaluate(() => window.resizes)).toBeGreaterThan(0)
})

test('a game that grows no way keeps its shape and has the soft copy behind it, never black', async ({ page }) => {
  await openStage(page, 'none')
  await page.evaluate(() => window.stage.fit(360, 640))
  expect(await box(page)).toEqual([0, 218.75, 360, 202.5])
  expect(await page.evaluate(() => window.told().view)).toEqual({ left: 0, top: 0, right: 320, bottom: 180 })
  // The frame copies itself into the fill in the same task; the fill sits behind the game and covers the box.
  await page.evaluate(() => window.frame(0, 0))
  const fill = await page.evaluate(() => {
    const [first] = document.querySelectorAll('div canvas') as unknown as HTMLCanvasElement[]
    if (!first || first === window.stage.canvas) return null
    const at = first.getBoundingClientRect()
    const g = first.getContext('2d') as CanvasRenderingContext2D
    return {
      at: [at.left, at.top, at.right, at.bottom],
      width: first.width,
      pixel: Array.from(g.getImageData(0, 0, 1, 1).data),
    }
  })
  expect(fill).not.toBeNull()
  expect(fill?.width).toBe(64)
  expect(
    (fill?.at[0] ?? 1) <= 0 && (fill?.at[1] ?? 1) <= 0 && (fill?.at[2] ?? 0) >= 360 && (fill?.at[3] ?? 0) >= 640,
  ).toBe(true)
  expect(fill?.pixel[3]).toBe(255)
})

test('pixel art grows by whole numbers and covers the box, its canvas clipped by a pixel', async ({ page }) => {
  await openStage(page, undefined, true)
  await page.evaluate(() => window.stage.fit(782, 360))
  expect(await box(page)).toEqual([-1, 0, 784, 360])
  expect(await page.evaluate(() => window.stage.view().scale)).toBe(2)
})

for (const [name, grows, pixelArt, width, height] of [
  ['upright, a game that grows', undefined, false, 360, 640],
  ['wide, pixel art', undefined, true, 782, 360],
  ['upright, a game that grows no way', 'none', false, 360, 640],
] as const)
  test(`seen() is the part always seen in the canvas's own pixels: ${name}`, async ({ page }) => {
    await openStage(page, grows, pixelArt)
    // Copied out of the canvas in the frame's own task: the red square is at its top left, the game's background at
    // its other corners, and the copy has the game's own shape.
    const read = await page.evaluate(
      ({ w, h }) => {
        window.stage.fit(w, h)
        window.frame(0, 0)
        const seen = window.stage.visibleArea()
        const copy = Object.assign(document.createElement('canvas'), { width: 320, height: 180 })
        const g = copy.getContext('2d') as CanvasRenderingContext2D
        g.drawImage(window.stage.canvas, seen.left, seen.top, seen.width, seen.height, 0, 0, 320, 180)
        const at = (x: number, y: number) => Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3))
        return { shape: seen.width / seen.height, corners: [at(2, 2), at(317, 2), at(2, 177), at(317, 177)] }
      },
      { w: width, h: height },
    )
    expect(read.shape).toBeCloseTo(320 / 180, 2)
    expect(read.corners).toEqual([
      [255, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ])
  })

test('G7: without a shell the view is whole, and a kept box rounds inward and clips again on fit', async ({ page }) => {
  await openStage(page)
  const views = await page.evaluate(() => {
    const { stage, clearView, told } = window
    const before = clearView()
    stage.fit(800, 360)
    const bare = clearView()
    const whole = told().view
    stage.setUncoveredArea({ left: 5, top: 11, width: 700, height: 340 })
    const first = clearView()
    stage.fit(640, 360)
    const next = clearView()
    stage.setUncoveredArea()
    return { before, bare, whole, first, next, restored: clearView(), view: told().view }
  })
  expect(views.before).toEqual({ left: 0, top: 0, right: 320, bottom: 180 })
  expect(views.bare).toEqual(views.whole)
  expect(views.first).toEqual({ left: -37, top: 6, right: 312, bottom: 175 })
  expect(views.next).toEqual({ left: 3, top: 6, right: 320, bottom: 175 })
  expect(views.restored).toEqual(views.view)
})
