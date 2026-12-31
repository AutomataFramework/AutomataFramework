import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  group,
  hostOf,
  playAnimation3D,
  setAnimation3D,
  step,
  type Simulation,
} from '@automataframework/core'
import { module3D, plainLook } from '@automataframework/3d'
import {
  animation3D,
  compose,
  giveFigures,
  playClip3D,
  pose,
  spawnFigure,
  type Figure,
} from '@automataframework/3d/scene'
import {
  addFloatingCapsule3D,
  capsuleFeet,
  loadPhysics3D,
  physicsModule3D,
  readRagdoll3D,
} from '@automataframework/physics'
import { detachPart3D } from '@automataframework/worlds'
import { syncCapsuleFigure } from '@automataframework/worlds/play'
import { snapshotOf } from '../../packages/core/src/content-set/snapshot.ts'

test('a capsule starts physics from the current clip before reach and look adjustments', async () => {
  const position3D = { x: 0, y: 0, z: 0 }
  const bind = compose(position3D)
  const joint = {
    name: 'head',
    parent: -1,
    position3D,
    rotation3D: { ...position3D, w: 1 },
    scale3D: { x: 1, y: 1, z: 1 },
    bind,
    inverseBind: bind,
  }
  const track = {
    joint: 0,
    path: 'position3D' as const,
    times: new Float32Array([0, 1]),
    values: new Float32Array([3, 0, 0, 63, 0, 0]),
    step: false,
  }
  const figure: Figure = {
    id: 'actor',
    model: 'body',
    regions: [{ id: 'helmet', index: 9, sockets: [] }],
    surface: 'mesh',
    rig: { joints: [joint] },
    clips: new Map([['walk', { name: 'walk', loop: true, seconds: 1, tracks: [track] }]]),
  }
  const walk = {
    id: 'walk',
    format: 1,
    kind: 'clip3D',
    source: { model: 'body', clip: 'walk' },
    framesPerSecond: 60,
    loop: true,
    markers: [],
  }
  const fall = animation3D.schema.parse({
    id: 'fall',
    kind: 'animation3D',
    format: 1,
    parameters: { amount: 'number' },
    layers: [{ id: 'body', start: 'one', states: [{ id: 'one', clip: 'walk' }], transitions: [] }],
    modifiers: [{ id: 'drop', type: 'physicalBone', joints: ['head'], blend: 'amount' }],
  })
  const content = snapshotOf([walk, fall], { walk, fall }, 0)
  const engine = await loadPhysics3D()
  const sync = (run: Simulation) => syncCapsuleFigure(run, actor, capsule)
  const builder = createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .add(physicsModule3D(engine))
    .systems({ onTick: [group('pose capsule', [sync], { phase: 'late', before: ['step clips 3D'] })] })
  detachPart3D(builder)
  const { plan } = await builder.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 5 })
  giveFigures(new Map([['actor', figure]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'actor')
  const capsule = addFloatingCapsule3D(simulation, 'hero', position3D)
  playClip3D(simulation.entities, actor, 'walk')
  playClip3D(simulation.entities, actor, 'walk', {}, 1)
  playAnimation3D(simulation, actor, 'fall')
  actor.get(pose)!.intent = { reach: { hand: 'left', target3D: position3D }, lookAt3D: { x: 5, y: 1, z: 1 } }
  setAnimation3D(simulation, actor, 'amount', 0)
  step(simulation, [])
  expect(readRagdoll3D(simulation, 'actor')).toEqual([])
  detachPart3D(simulation, 'actor', 'helmet')
  setAnimation3D(simulation, actor, 'amount', 1)
  step(simulation, [])
  const [bone] = readRagdoll3D(simulation, 'actor')
  expect(bone!.position3D.x).toBeCloseTo(4)
  expect(bone!.position3D.y).toBeCloseTo(capsuleFeet(simulation, capsule).y + 0.95)
  expect(bone!.rotation.w).toBeCloseTo(1)
  setAnimation3D(simulation, actor, 'amount', 0)
  step(simulation, [])
  expect(readRagdoll3D(simulation, 'actor')).toEqual([])
})
