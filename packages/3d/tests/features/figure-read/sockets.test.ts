import { expect, test } from 'bun:test'
import {
  createRollbackSession,
  createSimulation,
  defineGame,
  engineFor,
  gameFromPlan,
  hashState,
  hostOf,
  restoreState,
  serialize,
  step,
  subjectName,
  type Simulation,
  type World,
} from '@automataframework/core'
import { module3D, plainLook3D, sprite3D } from '../../../src/index.ts'
import {
  attachTo3D,
  compose3D,
  detach3D,
  figure3D,
  giveFigures3D,
  jointWorld3D,
  multiply3D,
  placeFigure3D,
  pose3D,
  readFigure3D,
  readGlb3D,
  rig3D,
  socketPose3D,
  spawnFigure3D,
  stepFigures3D,
  strideLayer3D,
  type BoneSocket3D,
} from '../../../src/scene.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

const grip: BoneSocket3D = {
  id: 'grip',
  joint: 'handRight',
  position3D: { x: 0, y: 0.25, z: 0 },
  rotation3D: { x: 0, y: 0, z: 1, w: 0 },
}
const guard = figure3D({
  format: 2,
  kind: 'figure3D',
  id: 'guard',
  model: 'body',
  sockets: [grip, { ...grip, id: 'spare', joint: 'handLeft' }],
})
const body = checked(readGlb3D('body.glb', glb(bendy())))
const loaded = checked(readFigure3D(guard, { body }, { body: 'body.glb' }))
const start = { players: 2, seed: 1 }
const idle = () => ({ down: [], sticks: {} })
const jump = { down: ['jump'], sticks: {} }

function equip(simulation: Simulation) {
  giveFigures3D(new Map([['guard', loaded]]), hostOf(simulation.entities))
  const actor = spawnFigure3D(simulation.entities, 'guard')
  const sword = simulation.spawn(subjectName({ name: 'sword' }))
  attachTo3D(simulation, sword, actor, 'grip')
}
function walk(simulation: Simulation) {
  const { entities, input, state } = simulation
  const actor = entities.queryFirst(rig3D)!
  const y = input.isDown('jump', 1) ? 2 : 0
  placeFigure3D(actor, { position3D: { x: state.tick / 4, y, z: 1 } })
  stepFigures3D(entities, () => [strideLayer3D(state.tick / 8)])
}
const game = defineGame({
  modules: [module3D({ looks: [plainLook3D()] })],
  systems: { onStart: [equip], onTick: [walk] },
})
async function running() {
  const { plan, content } = await engineFor(game).build()
  return createSimulation(plan, content, start)
}
function expectInHand(world: World) {
  const actor = world.queryFirst(rig3D)!
  const sword = world.queryFirst(subjectName)!
  const hand = jointWorld3D(loaded.rig, actor.get(pose3D)!.matrices, 'handRight', new Float32Array(16))
  const target = multiply3D(hand, compose3D(grip.position3D, grip.rotation3D))
  expect(sword.get(pose3D)!.root).toEqual(Array.from(target))
  return target
}

test('A-26a a sword stays in the hand through a walk, a jump and a load', async () => {
  using simulation = await running()
  const world = simulation.entities
  const actor = world.queryFirst(rig3D)!
  const before = serialize(simulation)
  const rest = socketPose3D(simulation, actor, 'grip')
  expect(rest).toEqual(compose3D({ x: 1.5, y: 0.875, z: 0 }, grip.rotation3D, { x: 0.5, y: 0.5, z: 0.5 }))
  expect(serialize(simulation)).toEqual(before)
  for (let tick = 0; tick < 3; tick++) {
    step(simulation, [idle(), idle()])
    expectInHand(world)
  }
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  expect(saved.entities[1].attachTo3D).toEqual([0])
  const leap = () => {
    step(simulation, [idle(), jump])
    expect(expectInHand(world)[13]).toBeCloseTo(2.875, 2)
    step(simulation, [idle(), idle()])
    expect(expectInHand(world)[13]).toBe(0.875)
    return hashState(simulation)
  }
  const result = leap()
  detach3D(simulation, world.queryFirst(subjectName)!)
  expect(restoreState(saved, simulation).ok).toBe(true)
  expectInHand(world)
  expect(leap()).toBe(result)
})

test('A-26a a late jump rolls the sword back with its owner', async () => {
  const { plan } = await engineFor(game).build()
  const session = createRollbackSession(gameFromPlan(game, plan), start, { place: 0 })
  using host = session.context
  for (let tick = 0; tick < 4; tick++) session.advance(idle)
  const height = expectInHand(host.world)[13]!
  session.receive({ type: 'inputs', place: 1, at: 1, from: 2, list: [idle(), jump] })
  session.advance()
  expect(session.rollbacks).toBe(1)
  expect(expectInHand(host.world)[13]).toBeCloseTo(height + 2, 6)
})

test('A-26a changing hands, missing sockets and detaching preserve the last valid pose', async () => {
  using simulation = await running()
  const world = simulation.entities
  const actor = world.queryFirst(rig3D)!
  const sword = world.queryFirst(subjectName)!
  sword.add(sprite3D({ picture: 'blade', position3D: { x: 0, y: 0, z: 0 } }))
  attachTo3D(simulation, sword, actor, 'spare')
  const held = serialize(simulation)
  expect(() => attachTo3D(simulation, sword, actor, 'gripx')).toThrow('Closest names: "grip".')
  expect(serialize(simulation)).toEqual(held)
  step(simulation, [])
  const last = socketPose3D(simulation, actor, 'spare')
  expect(sword.get(pose3D)!.root).toEqual(Array.from(last))
  expect(sword.get(sprite3D)!.position3D.x).toBe(-1.5)
  detach3D(simulation, sword)
  detach3D(simulation, sword)
  step(simulation, [idle(), jump])
  expect(socketPose3D(simulation, actor, 'spare')).not.toEqual(last)
  expect(sword.get(pose3D)!.root).toEqual(Array.from(last))
  expect(serialize(simulation).entities![1]).not.toHaveProperty('attachTo3D')
})

test('A-26a a sword changes owners and stays put when its new owner leaves', async () => {
  using simulation = await running()
  const world = simulation.entities
  const sword = world.queryFirst(subjectName)!
  const other = spawnFigure3D(world, 'guard', { position3D: { x: 4, y: 0, z: 0 } })
  attachTo3D(simulation, sword, other, 'grip')
  step(simulation, [])
  const held = socketPose3D(simulation, other, 'grip')
  expect(sword.get(pose3D)!.root).toEqual(Array.from(held))
  const saved = serialize(simulation)
  expect(saved.entities![1]).toMatchObject({ attachTo3D: [2] })
  expect(restoreState(saved, simulation).ok).toBe(true)
  const restored = world.queryFirst(subjectName)!
  world.query(rig3D)[1]!.destroy()
  step(simulation, [])
  expect(restored.get(pose3D)!.root).toEqual(Array.from(held))
  expect(serialize(simulation).entities![1]).not.toHaveProperty('heldSocket3D')
})
