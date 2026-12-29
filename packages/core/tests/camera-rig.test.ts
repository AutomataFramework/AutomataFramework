import { expect, test } from 'bun:test'
import {
  createCameraRigState,
  createEngine,
  createSimulation,
  entitiesOf,
  hashState,
  lerp,
  restoreState,
  serialize,
  shotStack,
  step,
  type Entity,
  type Simulation,
} from '../src/index.ts'

type Request = {
  position: number
  priority?: number
  blendTicks?: number
  ease?: 'straight' | 'smooth'
  target?: Entity | string
}

async function fixture() {
  const history: (number | undefined)[] = []
  const key = createCameraRigState<Request, number>('view', {
    destination(_simulation, request, previous) {
      history.push(previous)
      return request?.position ?? 0
    },
    between: lerp,
    blend: () => ({ ticks: 0, straight: false }),
    remap(request, entityOf) {
      return typeof request.target === 'number'
        ? { ...request, target: entityOf(request.target) ?? 'missing' }
        : request
    },
  })
  const { plan, content } = await createEngine().shared(key).build()
  const run = () => createSimulation(plan, content, { players: 1, seed: 7 })
  function next(simulation: Simulation) {
    step(simulation, [])
    return simulation.shared(key).resolve(simulation)
  }
  return { run, key, next, history }
}

test('each run resolves once per tick and cuts only when its winning shot changes', async () => {
  const { run, key, next, history } = await fixture()
  using first = run()
  using second = run()
  const rig = first.shared(key)
  expect(rig.current(first)).toBeUndefined()
  expect(serialize(first).shared?.view).toBeUndefined()
  expect(rig.resolve(first)).toBe(0)
  expect(rig.state.cut).toBeUndefined()
  const stack = shotStack(rig.shots)
  stack.take({ position: 3, priority: 2 })
  expect(rig.resolve(first)).toBe(0)
  expect(next(first)).toBe(3)
  expect(rig.state.cut).toBe(true)
  const low = stack.take({ position: 9, priority: 1 })
  expect(next(first)).toBe(3)
  expect(rig.state.cut).toBeUndefined()
  stack.release(low, { blendTicks: 8 })
  const winner = stack.take({ position: 5, priority: 2 })
  expect(next(first)).toBe(5)
  expect(rig.state.cut).toBe(true)
  stack.release(winner, { blendTicks: 2, ease: 'straight' })
  expect(next(first)).toBe(4)
  expect(rig.state.cut).toBeUndefined()
  expect(next(first)).toBe(3)
  expect(next(first)).toBe(3)
  expect(history).toEqual([undefined, undefined, 3, undefined, undefined, undefined, 3])
  expect(second.shared(key).shots.shots).toEqual([])
  expect(rig.current(second)).toBeUndefined()
  expect(rig.current(first)).toBe(3)
})

test('smooth and straight blends count game ticks and restart from the displayed pose', async () => {
  const { run, key, next } = await fixture()
  using simulation = run()
  const rig = simulation.shared(key)
  const stack = shotStack(rig.shots)
  rig.resolve(simulation)
  stack.take({ position: 32, blendTicks: 4 })
  expect(next(simulation)).toBe(5)
  expect(rig.resolve(simulation)).toBe(5)
  expect(next(simulation)).toBe(16)
  stack.take({ position: 32, blendTicks: 4, ease: 'straight' })
  expect(next(simulation)).toBe(20)
  step(simulation, [])
  expect(next(simulation)).toBe(28)
  expect(next(simulation)).toBe(32)
  expect(rig.state.blend).toBeUndefined()
  stack.take({ position: 1, blendTicks: 1 })
  expect(next(simulation)).toBe(1)
  expect(rig.state.cut).toBeUndefined()
  expect(rig.state.blend).toBeUndefined()
})

test('saved shots use creation order and restore live targets without disturbing a blend', async () => {
  const { run, key, next } = await fixture()
  using first = run()
  using second = run()
  first.spawn()
  const target = first.spawn()
  const rig = first.shared(key)
  const stack = shotStack(rig.shots)
  stack.take({ position: 1, target: 'guide' })
  rig.resolve(first)
  stack.take({ position: 9, target, blendTicks: 4, ease: 'straight' })
  expect(next(first)).toBe(3)
  const saved = structuredClone(serialize(first))
  expect(saved.shared!.view).toMatchObject({ shots: [{ request: { target: 'guide' } }, { request: { target: 1 } }] })
  expect(stack.active()?.request.target).toBe(target)
  expect(restoreState(saved, second).ok).toBe(true)
  const restored = second.shared(key)
  const other = entitiesOf(second.entities)[1]!
  expect(other).not.toBe(target)
  expect(shotStack(restored.shots).active()?.request.target).toBe(other)
  expect(restored.resolve(second)).toBe(3)
  expect(serialize(second)).toEqual(saved)
  for (const position of [5, 7, 9]) {
    expect(next(first)).toBe(position)
    expect(next(second)).toBe(position)
    expect(hashState(first)).toBe(hashState(second))
  }
})
