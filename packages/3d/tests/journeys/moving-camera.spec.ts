import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { buildModern, buildWorld } from '../../../../scripts/preview.ts'
import { renderLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import type { Surface3D } from '../../src/stage/stage.ts'

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(180000)

async function open(page: Page, example: 'modern' | 'world') {
  const folder = test.info().outputPath(example)
  const previous = process.env.AUTOMATA_CHARACTERIZE
  process.env.AUTOMATA_CHARACTERIZE = '1'
  try {
    await (example === 'modern' ? buildModern : buildWorld)(folder)
  } finally {
    if (previous === undefined) delete process.env.AUTOMATA_CHARACTERIZE
    else process.env.AUTOMATA_CHARACTERIZE = previous
  }
  await page.route('http://localhost/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(1) || 'index.html') }),
  )
  await page.goto('http://localhost/?look=' + (example === 'world' ? 'vintage' : 'modern'))
  await page.waitForFunction(() => !!window.corpus)
}

test('Modern High keeps occlusion on the doorway from frame zero through a pan', async ({ page }) => {
  await open(page, 'modern')
  const result = await page.evaluate(async () => {
    const { game, stage, newState, step } = window.corpus
    const scene = stage as typeof stage & Surface3D
    stage.looks!.setQuality('high')
    stage.fit(320, 480)
    let state = newState(game, { players: 1, seed: 3 })
    const { owner } = scene.views
    const { targets } = owner
    const read = async (name: string) => {
      const bytes = await owner.read(targets.get(name))
      return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
    }
    async function capture() {
      stage.draw(game, state)
      const colour = await read('colour')
      const copy = await read('copy')
      const velocity = await read('velocity')
      const screen = await scene.readScreen3D()
      let darkened = 0,
        moving = 0
      const profile = []
      // Left door jamb and the floor beneath it. Positive half floats sort in bit order.
      for (let y = 320; y < 358; y++)
        for (let x = 80; x < 130; x++) {
          const pixel = y * targets.width + x
          const index = pixel * 4
          if (copy[index]! < colour[index]!) darkened++
          if (velocity[pixel * 2]! & 0x7fff) moving++
          profile.push(0.2126 * screen[index]! + 0.7152 * screen[index + 1]! + 0.0722 * screen[index + 2]!)
        }
      return { darkened, moving, profile }
    }
    const first = await capture()
    const pan = async () => {
      for (let tick = 0; tick < 3; tick++) state = step(game, state, [{ down: [], sticks: { move: [1, 0] } }])
      return capture()
    }
    const middle = await pan()
    const last = await pan()
    for (let frame = 0; frame < 12; frame++) stage.draw(game, state)
    const settled = await capture()
    const differences = last.profile.map((value, index) => Math.abs(value - settled.profile[index]!))
    return {
      renderer: stage.rendererName(),
      width: targets.get('occlusion').description.width,
      darkened: [first.darkened, middle.darkened, last.darkened, settled.darkened],
      moving: [middle.moving, last.moving, settled.moving],
      error: differences.reduce((sum, value) => sum + value) / differences.length,
    }
  })
  expect(result.renderer).toBe('webgpu')
  expect(result.width).toBe(160)
  expect(Math.min(...result.darkened)).toBeGreaterThan(100)
  expect(result.moving[0]).toBeGreaterThan(1000)
  expect(result.moving[1]).toBeGreaterThan(1000)
  expect(result.moving[2]).toBe(0)
  expect(result.error).toBeLessThan(1)
})

test('Vintage keeps the market wall in shadow while walking to the pier', async ({ page }) => {
  await open(page, 'world')
  const result = await page.evaluate(async () => {
    const { game, stage, newState, step } = window.corpus
    const scene = stage as typeof stage & Surface3D
    stage.looks!.setQuality('high')
    stage.fit(640, 360)
    let state = newState(game, { players: 1, seed: 3 })
    const tick = (look: number, down: string[] = []) => {
      state = step(game, state, [{ down, sticks: { look: [look, 0] } }])
    }
    // Face the market wall and let the turn settle before walking.
    for (let i = 0; i < 14; i++) tick(-1)
    for (let i = 0; i < 12; i++) tick(0)
    const samples = []
    for (let frame = 0; frame <= 22; frame++) {
      if (frame) for (let i = 0; i < 11; i++) tick(0, frame === 1 && i === 0 ? ['walk'] : [])
      stage.draw(game, state)
      // oxlint-disable-next-line no-await-in-loop -- read each pose before advancing the walker
      const { width, height, owner, colour } = await scene.readTargets3D()
      const { view } = stage.view()
      const brick = []
      // Track the same brickwork in world space, excluding the foreground posts and the walker.
      for (const x of [0.15, 0.4, 0.65, 0.9])
        for (let row = 0; row < 12; row++) {
          const point = scene.project3D({ x, y: 0.4 + row * 0.25, z: 0 })
          if (!point.visible) continue
          const across = Math.floor(((point.x - view.left) * width) / (view.right - view.left))
          const down = Math.floor(((point.y - view.top) * height) / (view.bottom - view.top))
          const pixel = down * width + across
          if (owner[pixel] === 5) brick.push(colour[4 * pixel]!)
        }
      if (brick.length < 12) throw Error('Market wall obscured at frame ' + frame)
      samples.push(brick.reduce((sum, value) => sum + value) / brick.length)
    }
    return { samples, status: (state.game as { status: string }).status }
  })
  expect(result.status).toBe('toMarket')
  expect(Math.max(...result.samples) - Math.min(...result.samples)).toBeLessThan(12)
})
