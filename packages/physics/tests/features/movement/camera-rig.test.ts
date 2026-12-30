import { expect, test } from 'bun:test'
import { cameraState3D } from '../../../../3d/src/camera-rig/rig.ts'
import {
  cameraRig3D,
  camerasKind,
  rig,
  pose,
  clips,
  giveFigures,
  resolveScene,
  sceneKind3D,
  spawnFigure,
  useCamera3D,
} from '@automataframework/3d/scene'
import {
  createEngine,
  createSimulation,
  hashState,
  hostOf,
  normalize3D,
  restoreState,
  serialize,
  step,
  subjectName,
} from '@automataframework/core'
import { resolveTarget } from '../../../../3d/src/camera-rig/targets/index.ts'
import {
  addSceneBodies3D,
  bodyVelocity3D,
  capsuleFeet,
  loadPhysics3D,
  moveCharacter3D,
  physicsComponents3D,
  physicsModule3D,
  physicsStats3D,
} from '../../../src/index.ts'
import { liveWorld, stopWorld } from '../../../src/world/world.ts'
import { point } from '../../lib/physics.ts'

const scene = sceneKind3D({ components: physicsComponents3D }).schema.parse({
  format: 2,
  id: 'room',
  kind: 'scene3D',
  objects: [
    { id: 'hero', position3D: point(5), components: { characterController3D: {} } },
    {
      id: 'floor',
      position3D: point(-0.5),
      components: {
        body3D: { type: 'static', shapes: [{ id: 'base', shape: 'box', size3D: { x: 100, y: 1, z: 100 } }] },
      },
    },
  ],
})
const camera = { id: 'view', kind: 'cameras3D', format: 4, mode: 'firstPerson' }
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  assets: [],
  content: [{ id: camera.id, kind: camera.kind, path: 'view.json' }],
}
const cameraGame = await createEngine()
  .add(
    {
      name: 'camera',
      build(target) {
        target.kinds(camerasKind).traits(rig, pose, clips).shared(cameraState3D)
      },
    },
    physicsModule3D(await loadPhysics3D()),
  )
  .build({
    read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : camera)),
  })

const eyeHeight = 1.83
function setup(name: string) {
  const simulation = createSimulation(cameraGame.plan, cameraGame.content, { players: 1, seed: 7 })
  addSceneBodies3D(simulation, resolveScene(scene))
  giveFigures(
    new Map([
      [
        'guard',
        {
          id: 'guard',
          model: 'body',
          surface: 'mesh',
          clips: new Map(),
          rig: { joints: [] },
          bindEyeHeight: eyeHeight,
        },
      ],
    ]),
    hostOf(simulation.entities),
  )
  const actor = spawnFigure(simulation.entities, 'guard', { position3D: point(12) })
  actor.add(subjectName({ name }))
  useCamera3D(simulation, { target: actor, mode: 'firstPerson' })
  return simulation
}

function record(restore: boolean) {
  using simulation = setup('hero')
  const hashes: string[] = []
  let impacts = 0
  for (let tick = 0; tick < 90; tick++) {
    if (restore && (tick === 10 || tick === 70)) expect(restoreState(serialize(simulation), simulation).ok).toBe(true)
    const actor = simulation.query(subjectName)[0]!
    moveCharacter3D(simulation, 'hero', {
      direction3D: { x: 1, y: 0, z: 0 },
      jumpPressed: false,
      jumpHeld: false,
      sprint: false,
    })
    const { capsule } = liveWorld(simulation).characters.get('hero')!
    const feet = capsuleFeet(simulation, capsule)
    const target = resolveTarget(simulation, actor).target
    expect(target).toMatchObject({
      body: 'hero',
      position3D: feet,
      velocity3D: bodyVelocity3D(simulation, 'hero'),
      facing3D: normalize3D(capsule.facing3D),
      grounded: capsule.supported,
      landed: capsule.landed?.speed ?? 0,
      stridePhase: capsule.stepPhase,
      eyeHeight,
    })
    const shot = cameraRig3D(simulation, 'view')
    const { state } = simulation.shared(cameraState3D)
    const view = state.drives[state.active!]!.camera!
    expect(view.eye!.stridePhase).toBe(capsule.stepPhase)
    if (!tick) expect(shot.pose.position3D.y).toBeCloseTo(feet.y + eyeHeight)
    if (capsule.landed) {
      impacts++
      expect(view.eye!.landing).toBeGreaterThan(0)
      expect(view.dip.value).toBeLessThan(0)
    } else expect(view.eye!.landing).toBe(0)
    step(simulation, [])
    expect(resolveTarget(simulation, actor).target.landed).toBe(0)
    hashes.push(hashState(simulation))
  }
  expect(impacts).toBe(1)
  expect(liveWorld(simulation).characters.get('hero')!.capsule.stepPhase).toBeGreaterThan(0)
  return hashes
}

test('the rig follows capsule motion and bind-pose eyes through landing and restore', () => {
  expect(record(true)).toEqual(record(false))
})

test('a figure without a matching capsule uses its own position', () => {
  using simulation = setup('other')
  expect(cameraRig3D(simulation, 'view').pose.position3D.y).toBeCloseTo(12 + eyeHeight)
})

test('stopping physics removes the capsule source from the rig', () => {
  using simulation = setup('hero')
  using other = setup('hero')
  expect(restoreState(serialize(simulation), simulation).ok).toBe(true)
  const actor = simulation.query(subjectName)[0]!
  expect(resolveTarget(simulation, actor).target.body).toBe('hero')
  stopWorld(simulation)
  expect(cameraRig3D(other, 'view').pose.position3D.y).toBeCloseTo(
    capsuleFeet(other, liveWorld(other).characters.get('hero')!.capsule).y + eyeHeight,
  )
  expect(cameraRig3D(simulation, 'view').pose.position3D.y).toBeCloseTo(12 + eyeHeight)
})

test('entity-free physics simulations leave Koota world slots available', async () => {
  const engine = await loadPhysics3D()
  const { plan, content } = await createEngine().add(physicsModule3D(engine)).build()
  const simulations = []
  try {
    for (let seed = 0; seed < 20; seed++) simulations.push(createSimulation(plan, content, { players: 1, seed }))
    expect(physicsStats3D(engine).worlds).toBe(20)
  } finally {
    for (const simulation of simulations) simulation.destroy()
  }
  expect(physicsStats3D(engine).worlds).toBe(0)
})

test('a failed camera source registration releases the physics world', async () => {
  const engine = await loadPhysics3D()
  const failure = new Error('Registration failed')
  const physics = physicsModule3D(engine, (simulation) => {
    hostOf(simulation.state).parts.set = () => {
      throw failure
    }
    return {}
  })
  const { plan, content } = await createEngine().add(physics).build()
  expect(() => createSimulation(plan, content, { players: 1, seed: 7 })).toThrow(failure)
  expect(physicsStats3D(engine).worlds).toBe(0)
})
