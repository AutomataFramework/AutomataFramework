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
  type CameraRig,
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

async function fixture(ticks = 0) {
  const history: (number | undefined)[] = []
  const key = createCameraRigState<Request, number>('view', {
    destination(_simulation, request, previous) {
      history.push(previous)
      return request?.position ?? 0
    },
    between: lerp,
    blend: () => ({ ticks, straight: false }),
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

test('a stateful camera aliases its state as rig without saving the alias', async () => {
  type State = CameraRig<Request, number>['state']
  const key = createCameraRigState<Request, number, State, NonNullable<State['blend']>, []>('view', {
    open: (saved) => saved ?? { next: 0, shots: [] },
    frame: () => undefined,
  })
  const { plan, content } = await createEngine().shared(key).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const camera = simulation.shared(key)
  expect(camera.rig).toBe(camera.state)
  camera.rig.current = 3
  expect(serialize(simulation).shared?.view).toEqual({ next: 0, shots: [], current: 3 })
})

test('each run resolves once per tick and cuts only when its winning shot changes', async () => {
  const { run, key, next, history } = await fixture()
  using first = run()
  using second = run()
  const rig = first.shared(key)
  expect(rig).not.toHaveProperty('save')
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

test('a blend from an initial pose starts at tick zero', async () => {
  const { run, key } = await fixture()
  using simulation = run()
  const rig = simulation.shared(key)
  rig.state.current = 0
  shotStack(rig.shots).take({ position: 8, blendTicks: 4, ease: 'straight' })
  expect(rig.resolve(simulation)).toBe(2)
  expect(serialize(simulation).shared!.view).toMatchObject({ blend: { start: 0 } })
})

test('a 2D save counts the start tick as the first frame of a blend', async () => {
  const { run, key, next } = await fixture()
  using original = run()
  step(original, [])
  const saved = serialize(original)
  saved.shared = {
    view: {
      next: 1,
      shots: [{ id: '1', request: { position: 8 } }],
      active: '1',
      tick: 1,
      current: 2,
      blend: { from: 0, start: 1, ticks: 4, straight: true },
    },
  }
  using resumed = run()
  expect(restoreState(saved, resumed).ok).toBe(true)
  expect(resumed.shared(key).resolve(resumed)).toBe(2)
  for (const position of [4, 6, 8]) expect(next(resumed)).toBe(position)
  expect(resumed.shared(key).state.blend).toBeUndefined()
})

test('a destroyed shot target stays missing across a save and restore', async () => {
  const { run, key } = await fixture()
  using first = run()
  using second = run()
  const gone = first.spawn()
  shotStack(first.shared(key).shots).take({ position: 1, target: gone })
  gone.destroy()
  const saved = structuredClone(serialize(first))
  expect(restoreState(saved, second).ok).toBe(true)
  expect(shotStack(second.shared(key).shots).active()?.request.target).toBe('missing')
  expect(serialize(second)).toEqual(saved)
  expect(hashState(second)).toBe(hashState(first))
})

test.each([-1, NaN])('a default blend length of %s cuts to the destination', async (ticks) => {
  const { run, key, next } = await fixture(ticks)
  using simulation = run()
  const rig = simulation.shared(key)
  rig.resolve(simulation)
  shotStack(rig.shots).take({ position: 8 })
  expect(next(simulation)).toBe(8)
  expect(rig.state.cut).toBe(true)
})
