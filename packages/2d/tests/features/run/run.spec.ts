// A game with no shell: one loop (core's), one input reader (core's), its own context, WebGPU first.
import { expect, test } from '@playwright/test'
import { openRunPage, pixelOf, seenPixelOf } from './run-page.ts'

const pad = (axes: number[]) => ({
  index: 0,
  connected: true,
  axes,
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
})

test('a 2-second gap runs at most the core cap of steps', async ({ page }) => {
  await page.clock.install()
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runGame()]))
  await page.clock.runFor(500)
  await page.waitForFunction(() => window.games[0]?.ready)
  // The installed clock still runs in real time; paused, only the late frame below moves it.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  await page.clock.runFor(100)
  const before = await page.evaluate(() => window.games[0]?.state().tick ?? 0)
  // The next frame comes 2 seconds late, as after a hidden tab. Core's loop counts it as at most 100 ms: 6 steps.
  await page.clock.fastForward(2000)
  const after = await page.evaluate(() => window.games[0]?.state().tick ?? 0)
  expect(after - before).toBeGreaterThan(0)
  expect(after - before).toBeLessThanOrEqual(6)
})

test('with no shell, a pad moves the shape, and touch beats the pad in the same tick', async ({ page }) => {
  await page.addInitScript(() => {
    window.pads = []
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads, configurable: true })
  })
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runGame()]))
  await page.waitForFunction(() => window.games[0]?.ready)
  const start = await page.evaluate(() => window.games[0]?.state().game)
  await page.evaluate((p) => window.pads.push(p), pad([1, 0, 0, 0]))
  await page.waitForFunction((x) => (window.games[0]?.state().game.x ?? 0) > x + 10, start?.x ?? 0)
  expect((await page.evaluate(() => window.games[0]?.state().game))?.y).toBe(start?.y)
  // The pad still pushes right; a touch pushes down. Touch wins, so the shape goes down and no further right.
  await page.evaluate(() => window.games[0]?.touch('move', [0, 1]))
  const turned = await page.evaluate(() => window.games[0]?.state().game)
  await page.waitForFunction((y) => (window.games[0]?.state().game.y ?? 0) > y + 10, turned?.y ?? 0)
  const after = await page.evaluate(() => window.games[0]?.state().game)
  expect(after?.x).toBeLessThanOrEqual((turned?.x ?? 0) + 2)
})

test('two games on one page: each moves and draws only its own shape', async ({ page }) => {
  await openRunPage(
    page,
    '<canvas id="a" width="160" height="90"></canvas><canvas id="b" width="160" height="90"></canvas>',
  )
  await page.evaluate(() => {
    const [a, b] = ['a', 'b'].map((id) => document.getElementById(id) as HTMLCanvasElement)
    window.games = [window.runGame(a), window.runGame(b)]
  })
  await page.waitForFunction(() => window.games.every((game) => game.ready))
  await page.evaluate(() => window.games[0]?.touch('move', [1, 0]))
  await page.waitForFunction(() => (window.games[0]?.state().game.x ?? 0) > 100)
  await page.evaluate(() => window.games[0]?.touch('move', false))
  const [a, b] = await page.evaluate(() => window.games.map((game) => game.state().game))
  expect(a?.x).toBeGreaterThan(100)
  expect(b).toEqual({ x: 20, y: 20 })
  // Game a's shape is far right on its own canvas, and only there; game b's is still at the start on its own.
  const yellow = [255, 210, 63]
  const near = (got: number[]) => got.every((v, i) => Math.abs(v - (yellow[i] ?? 0)) < 30)
  expect(near(await pixelOf(page, '#a', Math.round((a?.x ?? 0) + 8), 28))).toBe(true)
  expect(near(await pixelOf(page, '#a', 28, 28))).toBe(false)
  expect(near(await pixelOf(page, '#b', 28, 28))).toBe(true)
  expect(near(await pixelOf(page, '#b', Math.round((a?.x ?? 0) + 8), 28))).toBe(false)
})

test('with no WebGPU the game draws with WebGL, and says so', async ({ page }) => {
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runGame()]))
  await page.waitForFunction(() => window.games[0]?.ready)
  const gpu = await page.evaluate(async () =>
    Boolean(await (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter()),
  )
  test.skip(gpu, 'this browser has WebGPU; the next file checks that case')
  expect(await page.evaluate(() => window.games[0]?.stats().renderer)).toBe('webgl')
  // The canvas fills the upright window now (step 10c), so the pixel is read in the part always seen.
  expect(await seenPixelOf(page, 28, 28)).toEqual([255, 210, 63])
})

test('a held picture the browser cancels, or a page left behind, stops the walk (4-h1)', async ({ page }) => {
  await openRunPage(page)
  await page.evaluate(() => (window.games = [window.runWalker()]))
  await page.waitForFunction(() => window.games[0]?.ready)
  const finger = (type: string, pointerId = 1) =>
    page.evaluate(
      ([kind, id]) => {
        const canvas = document.querySelector('canvas') as HTMLCanvasElement
        const at = canvas.getBoundingClientRect()
        const init = { pointerId: id, pointerType: 'touch', bubbles: true, clientX: at.x + 20, clientY: at.y + 20 }
        canvas.dispatchEvent(new PointerEvent(kind, init))
      },
      [type, pointerId] as const,
    )
  const x = () => page.evaluate(() => window.games[0]?.state().game.x ?? 0)
  const walksThenStops = async (end: () => Promise<unknown>) => {
    await finger('pointerdown')
    const from = await x()
    await page.waitForFunction((f) => (window.games[0]?.state().game.x ?? 0) > f + 5, from)
    await end()
    // Taken a few frames apart, the square stands still once the finger is gone.
    await page.waitForTimeout(100)
    const stopped = await x()
    await page.waitForTimeout(300)
    expect(await x()).toBe(stopped)
  }
  await walksThenStops(() => finger('pointercancel'))
  await walksThenStops(() => page.evaluate(() => window.dispatchEvent(new Event('blur'))))
  // A second finger lifted is not the one holding the picture: the walk goes on until that one lifts.
  await finger('pointerdown')
  await finger('pointerup', 2)
  const still = await x()
  await page.waitForFunction((f) => (window.games[0]?.state().game.x ?? 0) > f + 5, still)
  await finger('pointerup')
})
