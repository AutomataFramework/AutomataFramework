import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  secondsFromTicks,
  type QualityLevel,
} from '@automataframework/core'
import { addBody3D, loadPhysics3D, physicsModule3D, removeBody3D, setShapeEnabled3D } from '@automataframework/physics'
import { detachPart3D } from '../../../src/index.ts'
import { loose, looseWorld } from '../../../src/loose/world.ts'
import { origin, rotation3D } from '../../lib/detachment.ts'

const chunk = { figure: 'pilot', index: 37, position3D: { ...origin, y: 2 }, rotation3D, matrices: [] }
test('a frame spends at most four whole steps and keeps fractional time', () => {
  let steps = 0
  const world = looseWorld(() => ({
    secondsPerStep: secondsFromTicks(1),
    step() {
      steps++
    },
    sync() {},
    stop() {},
    pose: () => chunk,
    spawn() {},
    remove() {},
  }))
  const interval = 1000 * secondsFromTicks(1)
  for (const [time, total] of [
    [0, 0],
    [0.5, 0],
    [1, 1],
    [20.5, 5],
    [20.5, 5],
    [21, 6],
  ] as const) {
    world.frame(time * interval, 'low')
    expect(steps).toBe(total)
  }
})

async function open(quality: QualityLevel) {
  const engine = await loadPhysics3D()
  const builder = createEngine().add(physicsModule3D(engine))
  detachPart3D(builder)
  const { plan, content } = await builder.build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement, quality })
  let time = 0
  const advance = (frames: number) => {
    for (let frame = 0; frame < frames; frame++) drawFrame(simulation, renderer, time++ * 20)
  }
  return {
    advance,
    simulation,
    start() {
      advance(1)
      return renderer.shared(loose).world!
    },
    [Symbol.dispose]: () => plan.destroy(),
  }
}
for (const [quality, limit] of [
  ['low', 8],
  ['medium', 16],
  ['high', 32],
  ['ultra', 64],
] as const)
  test(quality + ' evicts only the oldest of ' + limit + ' loose bodies', async () => {
    using run = await open(quality)
    const world = run.start()
    for (let index = 0; index < limit; index++) world.spawn(chunk, 0, quality)
    expect(world.bodies.size).toBe(limit)
    expect(world.pose('1').position3D.y).toBe(2)
    world.spawn(chunk, 0, quality)
    expect(world.bodies.size).toBe(limit)
    expect(() => world.pose('1')).toThrow('Add body')
    expect(world.pose('2').position3D.y).toBe(2)
    expect(world.pose(String(limit + 1)).position3D.y).toBe(2)
    const burst = world.bodies.get('2')!
    expect(burst.particles(0)).toHaveLength(8)
    expect(burst.particles(301)).toHaveLength(0)
  })
test('a loose body rests on fixed copies and falls through opened and removed pieces', async () => {
  using run = await open('low')
  const body = { type: 'static', shapes: [{ shape: 'box', size3D: { x: 4, y: 0.2, z: 4 } }] } as const
  for (const [id, y] of [
    ['door', 1],
    ['floor', 0],
  ] as const)
    addBody3D(run.simulation, id, { ...body, shapes: [...body.shapes] }, { ...origin, y })
  const world = run.start()
  const id = world.spawn(chunk, 0, 'low')
  run.advance(50)
  expect(world.pose(id).position3D.y).toBeCloseTo(1.2, 1)
  setShapeEnabled3D(run.simulation, 'door', 0, false)
  run.advance(50)
  expect(world.pose(id).position3D.y).toBeCloseTo(0.2, 1)
  removeBody3D(run.simulation, 'floor')
  run.advance(50)
  expect(world.pose(id).position3D.y).toBeLessThan(0)
})
