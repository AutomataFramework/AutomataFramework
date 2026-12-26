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

async function doorway(page: Page, quality: 'high' | 'ultra') {
  await open(page, 'modern')
  const renderer = await page.evaluate(() => window.corpus.stage.rendererName())
  if (quality === 'ultra') test.skip(renderer === 'webgl2', 'Ultra requires WebGPU')
  const result = await page.evaluate(async (tier) => {
    const { game, stage, newState, step } = window.corpus
    const scene = stage as typeof stage & Surface3D
    stage.looks!.setQuality(tier)
    stage.fit(320, 480)
    let state = newState(game, { players: 1, seed: 3 })
    const webgpu = stage.rendererName() === 'webgpu'
    const { owner } = scene.views
    const { targets } = owner
    const read = async (name: string) => {
      const bytes = await owner.read(targets.get(name))
      return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
    }
    async function capture() {
      stage.draw(game, state)
      const colour = webgpu && (await read('colour'))
      const copy = webgpu && (await read('copy'))
      const velocity = webgpu && (await read('velocity'))
      const screen = await scene.readScreen3D()
      let darkened = 0,
        moving = 0
      const profile = []
      // Left door jamb and the floor beneath it. Positive half floats sort in bit order.
      for (let y = 320; y < 358; y++)
        for (let x = 80; x < 130; x++) {
          const pixel = y * targets.width + x
          const index = pixel * 4
          if (copy && colour && copy[index]! < colour[index]!) darkened++
          if (velocity && velocity[pixel * 2]! & 0x7fff) moving++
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
      width: webgpu ? targets.get('occlusion').description.width : undefined,
      lowered: scene.lowered(),
      changed: first.profile.filter((value, index) => Math.abs(value - last.profile[index]!) > 1).length,
      darkened: [first.darkened, middle.darkened, last.darkened, settled.darkened],
      moving: [middle.moving, last.moving, settled.moving],
      error: differences.reduce((sum, value) => sum + value) / differences.length,
    }
  }, quality)
  if (renderer === 'webgl2') {
    // Modern fits High to Low on WebGL2. The pan must still move and settle without AO or velocity targets.
    expect(result.lowered).toContainEqual(
      expect.objectContaining({ pass: 'ambientOcclusion', from: 'half', to: 'off' }),
    )
    expect(result.changed).toBeGreaterThan(100)
  } else {
    expect(result.width).toBe(quality === 'high' ? 160 : 320)
    expect(Math.min(...result.darkened)).toBeGreaterThan(100)
    expect(result.moving[0]).toBeGreaterThan(1000)
    expect(result.moving[1]).toBeGreaterThan(1000)
    expect(result.moving[2]).toBe(0)
  }
  expect(result.error).toBeLessThan(1)
  return renderer
}

test('Modern High keeps occlusion on the doorway from frame zero through a pan', async ({ page, browserName }) => {
  const renderer = await doorway(page, 'high')
  if (browserName === 'chromium') expect(renderer).toBe('webgpu')
})

test('Modern Ultra keeps occlusion on the doorway from frame zero through a pan', async ({ page }) => {
  await doorway(page, 'ultra')
})

test('Modern walkthrough compares moving and settled views through a full turn at Bay and Hall', async ({ page }) => {
  await open(page, 'modern')
  const turns = await page.evaluate(async () => {
    const { game, stage, newState, step } = window.corpus
    const scene = stage as typeof stage & Surface3D
    stage.looks!.setQuality('high')
    stage.fit(320, 180)
    let state = newState(game, { players: 1, seed: 3 })
    const pose = () => state.game as { station: string; yaw: number }
    const drag = (distance: number) => {
      state = step(game, state, [{ down: [], sticks: { 'look-drag': [distance, 0] } }])
      stage.draw(game, state)
    }
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs inside the page
    const differences = (first: Uint8Array, second: Uint8Array) => {
      let sum = 0
      for (let index = 0; index < first.length; index++)
        if (index % 4 !== 3) sum += Math.abs(first[index]! - second[index]!)
      return sum / (first.length * 0.75)
    }
    async function turn() {
      const start = pose().yaw
      const errors = []
      let previous: Uint8Array | undefined
      const changes = []
      for (let angle = 0; angle < 12; angle++) {
        // Approach each 30° station with a final 2° pan so the comparison starts in motion.
        drag(0.7)
        drag(0.05)
        // oxlint-disable-next-line no-await-in-loop -- capture before settling the same pose
        const moving = await scene.readScreen3D()
        for (let frame = 0; frame < 6; frame++) stage.draw(game, state)
        // oxlint-disable-next-line no-await-in-loop -- compare before turning again
        const settled = await scene.readScreen3D()
        errors.push(differences(moving, settled))
        if (previous) changes.push(differences(previous, settled))
        previous = settled
      }
      return { station: pose().station, rotation: pose().yaw - start, errors, changes }
    }
    const bay = await turn()
    for (let tick = 0; tick < 48; tick++) {
      state = step(game, state, [{ down: tick === 0 ? ['walk'] : [], sticks: {} }])
      if (tick % 4 === 0) stage.draw(game, state)
    }
    return [bay, await turn()]
  })
  expect(turns.map((turn) => turn.station)).toEqual(['Bay', 'Hall'])
  for (const turn of turns) {
    expect(turn.rotation).toBeCloseTo(2 * Math.PI)
    expect(Math.min(...turn.changes)).toBeGreaterThan(1)
    expect(Math.max(...turn.errors), turn.station).toBeLessThan(2)
  }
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
    const samples: number[] = []
    const outward = [
      { wall: 8, face: 5, name: 'market (0, 0)', excess: [] as number[] },
      { wall: 12, face: 9, name: 'quay (7, 0)', excess: [] as number[] },
      { wall: 16, face: 13, name: 'pier (11, 0)', excess: [] as number[] },
      { wall: 20, face: 17, name: 'basin (11, -8)', excess: [] as number[] },
    ]
    const returning = [
      { wall: 7, face: 6, name: 'market (7, 10)', excess: [] as number[] },
      { wall: 11, face: 10, name: 'quay (11, 10)', excess: [] as number[] },
      { wall: 15, face: 14, name: 'pier (18, 10)', excess: [] as number[] },
    ]
    async function walk(direction: 1 | -1) {
      for (let frame = 0; frame <= 22; frame++) {
        if (frame) for (let i = 0; i < 11; i++) tick(0, frame === 1 && i === 0 ? ['walk'] : [])
        stage.draw(game, state)
        // oxlint-disable-next-line no-await-in-loop -- read each pose before advancing the walker
        const { width, height, owner, colour } = await scene.readTargets3D()
        // The shaded face is on the right on the way out and on the left on the way back.
        for (const { wall, face, excess } of direction === 1 ? outward : returning) {
          let total = 0
          let rows = 0
          for (let row = 65; row <= 150; row++) {
            for (let column = 1; column < width - 12; column++) {
              const pixel = row * width + (direction === 1 ? column : width - 1 - column)
              const reference = pixel + direction * 12
              if (owner[pixel - direction] !== wall || owner[pixel] !== face || owner[reference] !== face) continue
              total += colour[4 * pixel]! - colour[4 * reference]!
              rows++
            }
          }
          if (rows >= 40) excess.push(total / rows)
        }
        if (direction === -1) continue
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
    }
    // Face the market wall and let the turn settle before walking.
    for (let i = 0; i < 14; i++) tick(-1)
    for (let i = 0; i < 12; i++) tick(0)
    await walk(1)
    const status = (state.game as { status: string }).status
    tick(0, ['recenter'])
    for (let i = 0; i < 4; i++) state = step(game, state, [{ down: [], sticks: { 'look-drag': [0.75, 0] } }])
    await walk(-1)
    return { samples, joints: [...outward, ...returning], status, returned: (state.game as { status: string }).status }
  })
  for (const { name, excess } of result.joints) {
    expect(excess.length, name).toBeGreaterThanOrEqual(5)
    expect.soft(Math.max(...excess), name).toBeLessThan(12)
  }
  expect(result.status).toBe('toMarket')
  expect(result.returned).toBe('toPier')
  expect(Math.max(...result.samples) - Math.min(...result.samples)).toBeLessThan(12)
})
