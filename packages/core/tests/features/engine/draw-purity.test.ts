import { expect, test } from 'bun:test'
import { createEngine, createSimulation, drawFrame, hashState, openRenderer, sharedObject } from '../../../src/index.ts'

const snapshot = 'ABcd'.repeat(64 * 1024)
const physics = sharedObject('physics', {
  create: () => ({ snapshot, bodies: { ball: 1 } }),
  save: (world) => ({ ...world, bodies: { ...world.bodies } }),
  load: () => ({ snapshot, bodies: { ball: 1 } }),
})
const start = { players: 1, seed: 17 }
const parent = {} as HTMLElement

test('development draws cost less than one replay hash on a 256 KiB physics snapshot', async () => {
  let prepares = 0
  let draws = 0
  const { plan, content } = await createEngine()
    .shared(physics)
    .systems({
      onPrepare: [
        () => {
          prepares++
        },
      ],
      onDraw: [
        () => {
          draws++
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, start)
  using renderer = await openRenderer(plan, { parent })
  const expected = hashState(simulation)
  drawFrame(simulation, renderer)
  const samples = Array.from({ length: 5 }, () => {
    const before = performance.now()
    const hash = hashState(simulation)
    const middle = performance.now()
    drawFrame(simulation, renderer)
    const after = performance.now()
    expect(hash).toBe(expected)
    return { hash: middle - before, frame: after - middle }
  })
  expect(prepares).toBe(6)
  expect(draws).toBe(6)
  expect(samples.filter(({ hash, frame }) => frame < hash).length).toBeGreaterThan(2)
})

test('a later draw still names a writer that changes the snapshot or its metadata', async () => {
  let change: (() => void) | undefined
  function writer() {
    change?.()
  }
  const { plan, content } = await createEngine()
    .shared(physics)
    .systems({ onDraw: [writer] })
    .build()
  using simulation = createSimulation(plan, content, start)
  using renderer = await openRenderer(plan, { parent })
  const world = simulation.shared(physics)
  drawFrame(simulation, renderer)
  change = () => {
    world.snapshot = snapshot.slice(0, -1) + 'e'
  }
  expect(() => drawFrame(simulation, renderer)).toThrow(/writer.*onTick/)
  change = () => {
    world.bodies.ball++
  }
  expect(() => drawFrame(simulation, renderer)).toThrow(/writer.*onTick/)
})
