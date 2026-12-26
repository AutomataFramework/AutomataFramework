import { createHash } from 'node:crypto'
import { test, expect } from 'bun:test'
import {
  type Json,
  createEngine,
  createSimulation,
  defineGame,
  hashState,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'
import {
  addBody2D,
  bodyPosition2D,
  bodyRotation2D,
  bodyVelocity2D,
  loadPhysics2D,
  moveBodyTo2D,
  physics2D,
  physicsModule2D,
  placeBody2D,
  removeBody2D,
  setBodyGravityScale2D,
  setBodyVelocity2D,
  setShapeEnabled2D,
  touches2D,
  worldQuery2D,
  type SavedPhysics2D,
} from '../../../src/2d.ts'
import { liveWorld2D } from '../../../src/world-2d/world.ts'
import { idle, play } from '../../lib/physics.ts'
import { crates, replayCrates } from '../../fixtures/crates-2d/game.ts'

const engine = await loadPhysics2D()
const origin = { x: 0, y: 0 }
const cube = { shape: 'box', size2D: { x: 16, y: 16 } } as const
const empty = () => play(defineGame({ modules: [physicsModule2D(engine)] }))
test('a position-driven platform carries a crate in 2D', () => {
  const game = empty()
  try {
    addBody2D(
      game.own,
      'lift',
      { type: 'kinematic', movedBy: 'position', shapes: [{ shape: 'box', size2D: { x: 96, y: 16 } }] },
      origin,
    )
    addBody2D(game.own, 'crate', { type: 'rigidbody', lockRotation: true, shapes: [cube] }, { x: 0, y: -16 })
    expect(() => moveBodyTo2D(game.own, 'crate', origin)).toThrow(/crate.*rigidbody/)
    for (let tick = 1; tick <= 120; tick++) {
      moveBodyTo2D(game.own, 'lift', { x: (tick * 16) / 60, y: 0 })
      game.advance(1)
    }
    expect(bodyPosition2D(game.own, 'crate').x).toBeGreaterThan(27)
  } finally {
    game.own.destroy()
  }
})
test('pixel queries see enabled layers, ground tags, rotated shapes and sorted sensors', () => {
  expect(physics2D({ pixelsPerMetre: 10 }).gravity2D.y).toBeCloseTo(98.1)
  const game = play(
    defineGame({ modules: [physicsModule2D(engine, () => ({ pixelsPerMetre: 32, layers: ['world', 'actor'] }))] }),
  )
  const { own } = game
  try {
    addBody2D(own, 'floor', { type: 'static', shapes: [{ ...cube, ground: 'wood' }] }, { x: 0, y: 40 })
    const query = worldQuery2D(own)
    const hit = query.ground(origin, 64)
    expect(hit).toMatchObject({ body: 'floor', ground: 'wood', distance: 32, position2D: { x: 0, y: 32 } })
    expect(hit?.normal2D.y).toBe(-1)
    expect(query.sight(origin, { x: 0, y: 50 }, { skip: ['floor'] })).toBeNull()
    expect(query.ground(origin, 64, { mask: ['actor'] })).toBeNull()
    expect(query.sweep(origin, { x: 0, y: 50 }, 4)?.distance).toBeCloseTo(28, 1)
    setShapeEnabled2D(own, 'floor', 0, false)
    expect(query.ground(origin, 64)).toBeNull()
    for (const id of ['zone', 'area'])
      addBody2D(
        own,
        id,
        { type: 'static', shapes: [{ shape: 'circle', radius: 10, sensor: true, mask: ['actor'] }] },
        origin,
      )
    expect(query.areasAt(origin)).toEqual(['area', 'zone'])
    addBody2D(
      own,
      'actor',
      { type: 'kinematic', shapes: [{ shape: 'capsule', radius: 2, height: 8, layer: 'actor' }] },
      origin,
      90,
    )
    expect(bodyRotation2D(own, 'actor')).toBeCloseTo(90)
    expect(() => moveBodyTo2D(own, 'actor', origin)).toThrow(/actor.*kinematic/)
    game.advance(1)
    expect(touches2D(own)).toEqual(['area', 'zone'].map((area) => ({ area, body: 'actor', phase: 'enter' })))
    game.advance(1)
    expect(touches2D(own).map((touch) => touch.phase)).toEqual(['stay', 'stay'])
    placeBody2D(own, 'actor', { x: 80, y: 10 }, 0)
    game.advance(1)
    expect(touches2D(own).map((touch) => touch.phase)).toEqual(['leave', 'leave'])
    removeBody2D(own, 'actor')
    expect(() => bodyPosition2D(own, 'actor')).toThrow('actor')
  } finally {
    own.destroy()
  }
})
test('the default snapshot omits damping calls and explicit damping survives a JSON save', () => {
  const game = empty()
  const { own } = game
  try {
    addBody2D(own, 'ball', { type: 'rigidbody', shapes: [{ shape: 'circle', radius: 8 }] }, origin)
    const live = liveWorld2D(own)
    // Rapier 0.21.0 ball of radius 0.5 and density 1000, with no damping setters.
    expect(createHash('sha256').update(live.world.takeSnapshot()).digest('hex')).toBe(
      'bc334082396488cec9f686f5d20e597459eb5b469c25486b1c77e7d6c1ee2f67',
    )
    const body = live.world.getRigidBody(live.bodies.get('ball')!)
    expect([body.linearDamping(), body.angularDamping()]).toEqual([0, 0])
    setBodyGravityScale2D(own, 'ball', 0)
    setBodyVelocity2D(own, 'ball', { x: 32, y: 0 })
    game.advance(60)
    expect(bodyVelocity2D(own, 'ball').x).toBe(32)
    expect(bodyPosition2D(own, 'ball').x).toBeCloseTo(32, 2)
  } finally {
    own.destroy()
  }
  const stack = play(crates(engine))
  try {
    stack.advance(30)
    const saved = JSON.parse(JSON.stringify(serialize(stack.state)))
    const data: SavedPhysics2D = saved.shared.physics2D
    expect(data.oneWay).toEqual(['ledge:0'])
    stack.advance(120)
    const hash = hashState(stack.state)
    const restored = restoreState<{}>(saved, stack.own)
    if (!restored.ok) throw Error(restored.missing)
    const live = liveWorld2D(stack.own)
    const crate = live.world.getRigidBody(live.bodies.get('crate1')!)
    expect([crate.linearDamping(), crate.angularDamping()]).toEqual([0.25, 0.75])
    expect([...live.oneWay]).toEqual(data.oneWay)
    let state = restored.state
    for (let tick = 0; tick < 120; tick++) state = step(stack.game, state, [idle, idle])
    expect(hashState(state)).toBe(hash)
  } finally {
    stack.own.destroy()
  }
})
test('late input restores the damped stack and replays to the recorded hash', async () => {
  const result = await replayCrates()
  expect(result).toEqual({ hash: '8cd233da93e3c48c', replayed: true, corrected: result.hash, rollbacks: 1 })
})
test('2D saves distinguish an unsupported format from damaged world data', async () => {
  const { plan, content } = await createEngine().add(physicsModule2D(engine)).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  const saved = serialize(simulation)
  const load = (value: Json) => restoreState({ ...saved, shared: { physics2D: value } }, simulation)
  expect(() => load({ format: 2 })).toThrow('This is not a save this game can read.')
  expect(() => load({ format: 1 })).toThrow('This save is damaged and cannot be read.')
  const data = saved.shared!.physics2D as SavedPhysics2D
  expect(() => load({ ...data, oneWay: ['missing:0'] })).toThrow('This save is damaged and cannot be read.')
  expect(restoreState(saved, simulation).ok).toBe(true)
})
