// Criteria 11, 12 and 14 in the browser: the cap the stage runs at, the renderer it names, and two games on one page
// each with their own physics world and camera.
import { expect, open, test, ticks } from '../lib/fixture.ts'

test('the stage names its renderer: WebGPU where the browser has it, else WebGL', async ({ page, game }) => {
  await open(page, game)
  const gpu = await page.evaluate(async () => {
    const own = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
    return own ? (await own.requestAdapter()) !== null : false
  })
  expect(await page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].stats().renderer)).toBe(
    gpu ? 'webgpu' : 'webgl',
  )
})

test('capped at 30, the stage draws no more than 30 frames a second', async ({ page, game }) => {
  await open(page, game, 'index.html?cap=30')
  await page.waitForTimeout(3500)
  const stats = await page.evaluate(
    () => (window as unknown as BlockoutWindow)['__automata'].stats() as unknown as { cap: number; fps: number },
  )
  expect(stats.cap).toBe(30)
  expect(stats.fps).toBeGreaterThan(0)
  expect(stats.fps).toBeLessThanOrEqual(31)
})

test('two games on one page each have their own world and camera', async ({ page, game }) => {
  await open(page, game, 'bare.html')
  await page.waitForFunction(() => typeof (window as unknown as BlockoutWindow).runBlockout === 'function')
  await page.evaluate(() => {
    const two = [0, 1].map(() => {
      const canvas = document.createElement('canvas')
      canvas.style.cssText = 'width:480px;height:270px'
      document.body.append(canvas)
      return (window as unknown as BlockoutWindow).runBlockout?.(canvas)
    })
    Object.assign(window, { two })
  })
  await page.waitForFunction(() => {
    const two = (window as unknown as { two: { ready: boolean }[] }).two
    return two.every((one) => one.ready)
  })
  await page.evaluate(() => {
    const [first] = (window as unknown as { two: { feed(inputs: unknown): void }[] }).two
    first?.feed([{ down: [], sticks: { move: [0, -1], camera: [0.5, 0], zoom: [0, 0] } }])
  })
  await ticks(page, 1)
  await page.waitForFunction(() => {
    const [first] = (window as unknown as { two: { state(): { game: { player: number[] } } }[] }).two
    return (first?.state().game.player[0] ?? 0) > 2
  })
  const [first, second] = await page.evaluate(() =>
    (window as unknown as { two: { state(): unknown; stats(): unknown }[] }).two.map((one) => ({
      state: one.state() as { game: { player: number[] }; camera?: { yaw: number } },
      stats: one.stats() as { renderer: string; camera: string },
    })),
  )
  expect(first?.state.game.player[0]).toBeGreaterThan(2)
  expect(second?.state.game.player).toEqual([0, 0, 0])
  expect(first?.state.camera?.yaw).not.toBe(second?.state.camera?.yaw)
  expect(first?.stats.camera).toBe('shoulder')
  expect(second?.stats.camera).toBe('shoulder')
})
