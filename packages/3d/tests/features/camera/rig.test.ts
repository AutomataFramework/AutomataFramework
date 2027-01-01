import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { automataBase } from '../../../../base-figures/src/index.ts'
import type { sceneSubjects3D } from '../../../src/module/subjects.ts'
import { createSequenceRunner, sequenceKind, type SequenceFile } from '../../../../extensions/src/entries/sequences.ts'
import { expect, test } from 'bun:test'
import {
  hostOf,
  stepSecondOrder,
  secondOrderState,
  createEngine,
  entitiesOf,
  createRuleManager,
  contentValue,
  sceneLighting,
  createFeel,
  Events,
  type Module,
  createSimulation,
  hashState,
  restoreState,
  serialize,
  step,
  subtract3D,
  secondsFromTicks,
  distance3D,
} from '@automataframework/core'
import { blendPose, pose as cameraPose, railFollow } from '../../../src/camera-rig/poses.ts'
import { resolveTarget } from '../../../src/camera-rig/targets/index.ts'
import legacy from '../follow-look/legacy.json' with { type: 'json' }
import { cameraState3D } from '../../../src/camera-rig/rig.ts'
import { plan as planCamera } from '../../../src/views/pane.ts'
import { module3D, plainLook } from '../../../src/index.ts'
import {
  atmospherePresets,
  addCameraTargetSource,
  followTarget,
  giveFigures,
  loadFigures,
  spawnFigure,
  placeFigure,
  compose,
  pose as figurePose,
  cutsceneCheck,
  cameraPresets,
  cameras3D,
  pitch as pitchAngle,
  cameraFacing3D,
  cameraFades,
  cameraComponents,
  cameraRig3D,
  releaseCamera3D,
  useCamera3D,
  nearestOnPath,
  pathPoint3D,
  pathLength3D,
  path3D,
  cameraMatrices,
  cameraRay,
  projectWithDepth,
  type CameraRequest3D,
  type CameraPose,
} from '../../../src/scene.ts'

function checkPitch({ position3D, target3D, pitch }: CameraPose) {
  expect(pitch).toBe(pitchAngle(subtract3D(target3D, position3D)))
}
const point = (x: number, y = 0, z = 0) => ({ x, y, z })
const start = { position3D: point(0, 0, 4), target3D: point(0) }
const end = { position3D: point(4, 0, 4), target3D: point(4) }
const path = {
  format: 1,
  id: 'route',
  kind: 'path3D',
  curve: 'straight',
  points: [start, end].map(({ position3D }, index) => ({ id: index ? 'end' : 'start', position3D })),
} as const
async function run(settings: object = {}, ...modules: Module[]) {
  const files = [
    path,
    { ...atmospherePresets.day!, id: 'clear' },
    {
      format: 1,
      id: 'fixture',
      kind: 'prefab3D',
      objects: [
        {
          id: 'bulb',
          components: {
            light3D: { id: 'glow', type: 'point', position3D: point(0), colour: '#ffffff', range: 3, lumens: 60 },
          },
        },
      ],
    },
    { id: 'rig', kind: 'cameras3D', format: 3, mode: 'fixed', fixed: start, ...settings },
    {
      format: 2,
      id: 'room',
      kind: 'scene3D',
      objects: [
        {
          id: 'post',
          prefab: 'fixture',
        },
        {
          id: 'lantern',
          components: {
            light3D: { id: 'lamp', type: 'point', position3D: point(0), colour: '#ffddbb', range: 3, lumens: 40 },
          },
        },
        { id: 'wide', components: { camera3D: { widen: 6 } } },
        { id: 'side', components: { camera3D: { mode: 'shoulder', settings: { tiers: { middle: 1.6 } } } } },
        { id: 'door', position3D: end.position3D, components: { camera3D: { default: true, mode: 'fixed' } } },
        {
          id: 'crossing',
          components: { camera3D: { mode: 'rail', rail: 'route', aim: 'fixed', settings: { fieldOfView: 63 } } },
        },
      ],
    },
  ]
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [96, 48],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: files.map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  }
  const read = async (fileName: string) =>
    new TextEncoder().encode(
      JSON.stringify(fileName === 'automata.json' ? manifest : files.find((file) => file.id + '.json' === fileName)),
    )
  const { plan, content } = await createEngine()
    .add(module3D({ scene: 'room', looks: [plainLook()] }), ...modules)
    .build({ read })
  return createSimulation(plan, content, { players: 1, seed: 3 })
}
test('a resolved rig carries its lens settings without adding defaults to other rigs', async () => {
  const physical = { aperture: 4, shutter: 0.01, sensitivity: 400 }
  using configured = await run({ physical, atmosphere: 'clear' })
  using standard = await run()
  expect(cameraRig3D(configured, 'rig')).toMatchObject({ physical, atmosphere: 'clear' })
  expect(cameraRig3D(standard, 'rig')).not.toHaveProperty('physical')
})

test('the headless rig faces north then east without changing the state hash', async () => {
  using simulation = await run()
  const initial = hashState(simulation)
  expect(cameraFacing3D(simulation)).toBeUndefined()
  expect(hashState(simulation)).toBe(initial)
  cameraRig3D(simulation, 'rig')
  expect(cameraFacing3D(simulation)).toEqual({ position2D: { x: 0, y: 4 }, degrees: 0 })
  useCamera3D(simulation, { shot: { position3D: point(-3, 8, 2), target3D: point(4, 1, 2) }, blendTicks: 0 })
  step(simulation, [])
  cameraRig3D(simulation, 'rig')
  const saved = serialize(simulation)
  const before = hashState(simulation)
  const east = { position2D: { x: -3, y: 2 }, degrees: 90 }
  expect(cameraFacing3D(simulation)).toEqual(east)
  expect(hashState(simulation)).toBe(before)
  using restored = await run()
  expect(restoreState(saved, restored).ok).toBe(true)
  expect(cameraFacing3D(restored)).toEqual(east)
  expect(hashState(restored)).toBe(before)
})

test('a path measures the closing segment and finds the nearest place in three dimensions', () => {
  const route = { ...path, closed: true }
  expect(path3D.schema.safeParse(route).success).toBe(true)
  expect(pathPoint3D(route, 1.25)).toEqual(point(3, 0, 4))
  expect(pathLength3D(route)).toBe(8)
  expect(nearestOnPath(route, point(3, 2, 5))).toBe(0.75)
  expect(pathPoint3D({ ...path, curve: 'smooth' }, 0.5)).toEqual(point(2, 0, 4))
})
const cases = [
  ['cut', { shot: end, blendTicks: 0 }],
  ['move', { shot: end, blendTicks: 4, ease: 'straight' }],
  ['orbit', { orbit: { centre3D: point(0), degrees: 90, ticks: 4 }, ease: 'straight' }],
  ['ride', { rail: { id: 'route', ticks: 4, aim3D: point(0) }, ease: 'straight' }],
  ['blend', { camera: 'door', blendTicks: 4 }],
  ['reset', { shot: end, blendTicks: 0 }],
] as const satisfies readonly (readonly [string, CameraRequest3D])[]
for (const [name, request] of cases)
  test(name + ' gives the reference pose on each tick and after loading', async () => {
    using simulation = await run({ body: 'dolly', aim: 'look', extensions: ['zoom'] })
    const next = () => {
      step(simulation, [])
      return cameraRig3D(simulation, 'rig').pose
    }
    expect(next().position3D).toEqual(start.position3D)
    const id = useCamera3D(simulation, request)
    if (name === 'reset') {
      next()
      releaseCamera3D(simulation, id, { blendTicks: 4, ease: 'straight' })
    }
    function check(tick: number) {
      const pose = next()
      const t = tick / 4
      const share = name === 'cut' ? 1 : name === 'blend' ? t * t * (3 - 2 * t) : name === 'reset' ? 1 - t : t
      const angle = (t * Math.PI) / 2
      const x = name === 'orbit' ? -4 * Math.sin(angle) : 4 * share
      expect(pose.position3D.x).toBeCloseTo(x, 5)
      expect(pose.position3D.z).toBeCloseTo(name === 'orbit' ? 4 * Math.cos(angle) : 4, 5)
      expect(pose.target3D.x).toBeCloseTo(name === 'orbit' || name === 'ride' ? 0 : x, 5)
      expect(pose.position3D.y).toBe(0)
      expect(pose.target3D.y).toBe(0)
      expect(pose.target3D.z).toBe(name === 'blend' || (name === 'reset' && tick < 4) ? 3 : 0)
      const yaw = name === 'orbit' ? 90 * t : name === 'ride' ? (-Math.atan(t) * 180) / Math.PI : 0
      expect(pose.yaw).toBeCloseTo(yaw, 5)
      checkPitch(pose)
      expect(pose.pitch).toBeCloseTo(0, 5)
      expect(pose.projection).toEqual({ type: 'perspective', fieldOfView: 50 })
      return pose
    }
    check(1)
    check(2)
    const save = structuredClone(serialize(simulation))
    const finish = () => [check(3), check(4), hashState(simulation)]
    const expected = finish()
    expect(restoreState(save, simulation).ok).toBe(true)
    expect(finish()).toEqual(expected)
  })
test('3D saves replace live targets with creation indices and preserve named and missing targets', async () => {
  using original = await run()
  const missing = original.spawn()
  const target = original.spawn()
  useCamera3D(original, { target: 'door' })
  useCamera3D(original, { target: missing })
  useCamera3D(original, { target })
  missing.destroy()
  const index = entitiesOf(original.entities).indexOf(target)
  const saved = structuredClone(serialize(original))
  expect(saved.shared!.cameraRig3D).toMatchObject({
    shots: [{ request: { target: 'door' } }, { request: { target: -1 } }, { request: { target: index } }],
  })
  using resumed = await run()
  expect(restoreState(saved, resumed).ok).toBe(true)
  const targets: (string | number | undefined)[] = resumed
    .shared(cameraState3D)
    .state.shots.map((shot) => shot.request.target)
  expect(targets).toEqual(['door', -1, entitiesOf(resumed.entities)[index]])
  expect(targets[2]).not.toBe(target)
  expect(hashState(resumed)).toBe(hashState(original))
})

test('a saved elapsed glide resumes at the same tick and saves its start instead', async () => {
  using original = await run()
  cameraRig3D(original, 'rig')
  step(original, [])
  step(original, [])
  useCamera3D(original, { shot: end, blendTicks: 4, ease: 'straight' })
  cameraRig3D(original, 'rig')
  step(original, [])
  expect(cameraRig3D(original, 'rig').pose.position3D.x).toBe(2)
  const saved = structuredClone(serialize(original))
  const rig = saved.shared!.cameraRig3D as {
    tick: number
    blend: { from: CameraPose; start?: number; elapsed?: number }
  }
  const blend = { from: rig.blend.from, ticks: 4, straight: true, glide: true }
  rig.blend = { ...blend, elapsed: 2 }
  using resumed = await run()
  expect(restoreState(saved, resumed).ok).toBe(true)
  expect(serialize(resumed).shared!.cameraRig3D).toMatchObject({ blend: { ...blend, start: rig.tick - 1 } })
  expect(serialize(resumed).shared!.cameraRig3D).not.toHaveProperty('blend.elapsed')
  expect(resumed.shared(cameraState3D).state.blend?.elapsed).toBe(2)
  expect(cameraRig3D(resumed, 'rig').pose.position3D.x).toBe(2)
  for (const x of [3, 4]) {
    step(original, [])
    step(resumed, [])
    const pose = cameraRig3D(resumed, 'rig').pose
    expect(pose).toEqual(cameraRig3D(original, 'rig').pose)
    expect(pose.target3D.x).toBe(x)
    expect(hashState(resumed)).toBe(hashState(original))
  }
  expect(serialize(resumed).shared!.cameraRig3D).not.toHaveProperty('blend')
})

test('hitstop holds a camera blend and resumes on the next pose', async () => {
  const feel = createFeel({
    format: 1,
    kind: 'feel',
    id: 'feel',
    entries: [{ id: 'impact', event: 'hit', hitstopTicks: 2 }],
  })
  using simulation = await run({}, feel)
  cameraRig3D(simulation, 'rig')
  useCamera3D(simulation, { shot: end, blendTicks: 4, ease: 'straight' })
  const next = () => {
    step(simulation, [])
    return cameraRig3D(simulation, 'rig').pose
  }
  simulation.trigger(Events.hit)
  const impact = next()
  expect(impact.position3D.x).toBe(1)
  expect(next()).toEqual(impact)
  expect(next()).toEqual(impact)
  expect(next().position3D.x).toBe(2)
  expect(next().position3D.x).toBe(3)
  expect(next().position3D).toEqual(end.position3D)
})
test('each preset fills ordinary fields, and a label alone changes nothing', async () => {
  for (const preset of Object.values(cameraPresets)) {
    // oxlint-disable-next-line no-await-in-loop -- release each simulation before opening the next.
    using simulation = await run(preset)
    const rig = cameraRig3D(simulation, 'rig')
    expect(rig.mode).toBe(preset.mode)
    expect(rig.pose.projection).toEqual(preset.projection)
    checkPitch(rig.pose)
    if (preset.pitch) {
      expect(rig.pose.pitch).toBeCloseTo(preset.pitch, 10)
      expect(rig.pose.position3D.y).toBeGreaterThan(rig.pose.target3D.y)
    }
    if (preset.yaw !== undefined) expect(rig.pose.yaw).toBe(preset.yaw)
    if (preset.mode === 'firstPerson') {
      expect(rig.pose.position3D.x).toBe(0)
      expect(rig.pose.position3D.y).toBe(1.58)
      expect(rig.pose.position3D.z).toBeCloseTo(-0.08, 14)
    }
  }
  using simulation = await run({ preset: 'topDown' })
  expect(cameraRig3D(simulation, 'rig').mode).toBe('fixed')
  expect(() => useCamera3D(simulation, { mode: 'orbit', shot: end })).toThrow('Choose one camera')
})
test('parallel rays start at their own near point and view depth never changes pixel size', () => {
  const view = { left: 0, top: 0, right: 160, bottom: 80 }
  const camera = { ...start, projection: { type: 'orthographic', height: 8 } as const, near: 1, far: 20 }
  const matrices = cameraMatrices(camera, view)
  for (const z of [0, -10]) {
    const pixel = projectWithDepth(matrices, view, point(2, 1, z))
    expect(pixel).toEqual({ x: 100, y: 30, visible: true, distance: 4 - z })
  }
  const ray = cameraRay(camera, view, { x: 100, y: 30 })
  expect(ray.origin3D).toEqual(point(2, 1, 3))
  expect(ray.direction3D).toEqual(cameraRay(camera, view, { x: 70, y: 0 }).direction3D)
})

test('a scene override changes only the fields it names', () => {
  for (const mode of ['shoulder', 'orbit', 'firstPerson', 'rail'])
    expect(cameraComponents.camera3D.parse({ mode, settings: { fieldOfView: 65 } }).settings).toEqual({
      fieldOfView: 65,
    })
  for (const mode of ['shoulder', 'orbit', 'firstPerson']) {
    const settings = { dip: { response: { frequency: 2 } }, pointerSmoothing: false }
    expect(cameraComponents.camera3D.parse({ mode, settings }).settings).toEqual(settings)
  }
  expect(() => cameraComponents.camera3D.parse({ mode: 'orbit', rail: 'route' })).toThrow('Choose one camera')
})
test('a rail following a subject stops at walls and fades blocking props', async () => {
  using simulation = await run()
  useCamera3D(simulation, { target: 'door', rail: { id: 'route', at: 0 }, blendTicks: 0 })
  const rig = cameraRig3D(simulation, 'rig', {
    ground: () => null,
    sight: () => null,
    areasAt: () => [],
    sweep(_from, _to, _radius, ask) {
      const body = ask?.mask?.includes('props') ? 'sign' : 'wall'
      return ask?.skip?.includes(body)
        ? null
        : { body, ground: 'stone', position3D: point(2), normal3D: point(1), distance: 2 }
    },
  })
  expect(rig.pose.position3D.x).toBeGreaterThan(2)
  expect(cameraFades(simulation).sign).toBeLessThan(1)
})
test('a glide interpolates aim and lens while a lower priority request waits', async () => {
  using simulation = await run()
  cameraRig3D(simulation, 'rig')
  const id = useCamera3D(simulation, {
    shot: { ...end, target3D: point(2, 4, -2), projection: { type: 'perspective', fieldOfView: 70 } },
    priority: 1,
    blendTicks: 2,
  })
  useCamera3D(simulation, { shot: { object: 'door' } })
  step(simulation, [])
  const { pose } = cameraRig3D(simulation, 'rig')
  expect(pose.target3D).toEqual(point(1, 2, -1))
  expect(pose.projection).toEqual({ type: 'perspective', fieldOfView: 60 })
  releaseCamera3D(simulation, id, { blendTicks: 0 })
  step(simulation, [])
  expect(cameraRig3D(simulation, 'rig').pose.target3D).toEqual(point(4, 0, 3))
})

test('a named rail keeps its own aim and resumes the spring at the saved tick', async () => {
  using simulation = await run()
  useCamera3D(simulation, { camera: 'crossing', target: 'door', blendTicks: 0 })
  function next() {
    step(simulation, [])
    const rig = cameraRig3D(simulation, 'rig')
    expect(rig.mode).toBe('rail')
    expect(rig.pose.projection).toEqual({ type: 'perspective', fieldOfView: 63 })
    expect(rig.pose.target3D).toEqual({ ...rig.pose.position3D, z: 3 })
    return rig.pose.position3D.x
  }
  expect(next()).toBe(0)
  const first = next()
  expect(first).toBeGreaterThan(0)
  const saved = structuredClone(serialize(simulation))
  const values = [next(), next(), next()]
  expect(values[0]).toBeGreaterThan(first)
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect([next(), next(), next()]).toEqual(values)
})

for (const mode of ['orbit', 'shoulder', 'firstPerson'])
  test(mode + ' looks down at negative pitch and turns in the direction of the drag', async () => {
    using simulation = await run({ mode, pitch: -20, turns: true })
    const initial = cameraRig3D(simulation, 'rig').pose
    checkPitch(initial)
    expect(initial.position3D.y).toBeGreaterThan(initial.target3D.y)
    expect(initial.pitch).toBeCloseTo(-20, 10)
    step(simulation, [{ down: [], sticks: { 'look-drag': [0, 0.1] } }])
    let turned = cameraRig3D(simulation, 'rig').pose
    if (mode !== 'firstPerson') {
      expect(turned.pitch).toBe(initial.pitch)
      for (let tick = 0; tick < 45; tick++) {
        step(simulation, [])
        turned = cameraRig3D(simulation, 'rig').pose
        if (tick === 0) expect(turned.pitch).toBeLessThan(initial.pitch)
      }
    }
    checkPitch(turned)
    expect(turned.pitch - initial.pitch).toBeCloseTo(-4, 10)
  })

test('an isometric orbit keeps its pitch through the first and last ticks of a blend', async () => {
  using simulation = await run(cameraPresets.isometric)
  const from = cameraRig3D(simulation, 'rig').pose
  useCamera3D(simulation, { mode: 'shoulder', blendTicks: 4 })
  for (let tick = 1; tick <= 4; tick++) {
    step(simulation, [])
    const { pose } = cameraRig3D(simulation, 'rig')
    checkPitch(pose)
    expect(pose.pitch).toBeCloseTo(from.pitch, 10)
  }
})

for (const at of [1, 'follow'] as const)
  test('rail at ' + at + ' uses the rig blend duration unless explicitly cut', async () => {
    const settings = { blend: { seconds: secondsFromTicks(2) } }
    using blended = await run(settings)
    using cut = await run(settings)
    const request = { target: 'door', rail: { id: 'route', at } }
    for (const simulation of [blended, cut]) cameraRig3D(simulation, 'rig')
    useCamera3D(blended, request)
    useCamera3D(cut, { ...request, blendTicks: 0 })
    for (const share of [0.5, 1]) {
      step(blended, [])
      step(cut, [])
      const { pose } = cameraRig3D(blended, 'rig')
      const direct = cameraRig3D(cut, 'rig').pose
      checkPitch(pose)
      if (at === 'follow' && share === 0.5) expect(direct.position3D.x).toBe(0)
      else expect(direct.position3D.x).toBeGreaterThan(0)
      expect(pose.position3D.x).toBeCloseTo(direct.position3D.x * share, 10)
    }
  })

test('a plan rejects a cut at or beyond the far plane', () => {
  const camera = {
    ...start,
    position3D: point(0, 8),
    near: 1,
    far: 10,
    projection: { type: 'orthographic', height: 6 } as const,
  }
  expect(planCamera(camera, 2).near).toBe(6)
  for (const cut of [-2, -5]) expect(() => planCamera(camera, cut)).toThrow(RangeError)
})

test('partial shoulder tiers inherit the other stops from the rig', async () => {
  const settings = { tiers: { middle: 1.6 } }
  expect(cameraComponents.camera3D.parse({ mode: 'shoulder', settings }).settings).toEqual(settings)
  using simulation = await run({ shoulder: { restTier: 'far', tiers: { far: 3 } } })
  useCamera3D(simulation, { camera: 'side' })
  const { position3D, target3D } = cameraRig3D(simulation, 'rig').pose
  expect(distance3D(position3D, target3D)).toBeCloseTo(3, 10)
})

test('starting yaw has the same limits as orbit yaw', () => {
  for (const yaw of [-180, 180]) expect(cameras3D({ yaw }).yaw).toBe(yaw)
  for (const yaw of [-181, 181]) expect(() => cameras3D({ yaw })).toThrow()
})

test('orbit pitch sets the same view as a starting pitch', async () => {
  using nested = await run({ mode: 'orbit', orbit: { pitch: -32 } })
  using top = await run({ mode: 'orbit', pitch: -32 })
  expect(cameraRig3D(nested, 'rig').pose).toEqual(cameraRig3D(top, 'rig').pose)
})

test('the six legacy calls replay the A-26 requests pose for pose', async () => {
  const seconds = secondsFromTicks(4)
  const shot = { ...end, fieldOfView: 57 }
  const old: SequenceFile = {
    id: 'film',
    kind: 'sequence',
    format: 1,
    steps: [
      { type: 'call', name: 'camera.cut', params: { object: 'door', fieldOfView: 45 } },
      { type: 'call', name: 'camera.move', params: { ...shot, seconds, ease: 'straight' } },
      { type: 'call', name: 'camera.orbit', params: { around3D: point(0), degrees: 90, seconds, ease: 'straight' } },
      {
        type: 'call',
        name: 'camera.rail',
        params: { rail: 'route', from: 0, to: 1, target3D: point(0), seconds, ease: 'smooth' },
      },
      { type: 'call', name: 'camera.blend', params: { camera: 'door', seconds } },
      { type: 'call', name: 'camera.reset', params: { seconds } },
    ],
  }
  const requests = [
    { shot: { object: 'door', projection: { type: 'perspective', fieldOfView: 45 } }, blendTicks: 0 },
    { shot: { ...end, projection: { type: 'perspective', fieldOfView: 57 } }, blendTicks: 4, ease: 'straight' },
    { orbit: { centre3D: point(0), degrees: 90, ticks: 4 }, ease: 'straight' },
    { rail: { id: 'route', from: 0, to: 1, ticks: 4, aim3D: point(0) }, ease: 'smooth' },
    { camera: 'door', blendTicks: 4 },
    { release: true, blendTicks: 4 },
  ] as const
  const upgraded = contentValue(sequenceKind, old)
  expect(upgraded.steps).toEqual(
    requests.map((request, index) => ({
      id: 'step-' + (index + 1),
      type: 'camera3D',
      shot: request,
      ticks: index ? 4 : 1,
    })),
  )
  const director = createSequenceRunner(createRuleManager(), [old])
  using directed = await run({}, director)
  using reference = await run()
  for (const simulation of [directed, reference]) cameraRig3D(simulation, 'rig')
  director.start(directed, 'film')
  const next = () => {
    step(directed, [])
    return structuredClone(cameraRig3D(directed, 'rig').pose)
  }
  let previous = ''
  const expected: ReturnType<typeof next>[] = []
  for (const [index, request] of requests.entries()) {
    if (previous) releaseCamera3D(reference, previous, { blendTicks: 'release' in request ? 4 : 0 })
    if (!('release' in request)) previous = useCamera3D(reference, request)
    for (let tick = 0; tick < (index ? 4 : 1); tick++) {
      step(reference, [])
      expected.push(structuredClone(cameraRig3D(reference, 'rig').pose))
    }
  }
  for (const pose of expected.slice(0, 7)) expect(next()).toEqual(pose)
  const save = structuredClone(serialize(directed))
  const complete = () => {
    for (const pose of expected.slice(7)) expect(next()).toEqual(pose)
    expect(next().position3D).toEqual(start.position3D)
    expect(director.running(directed)).toEqual([])
    return hashState(directed)
  }
  const hash = complete()
  expect(restoreState(save, directed).ok).toBe(true)
  expect(complete()).toBe(hash)
})
test('an area wins until a higher priority shot takes over and returns control', async () => {
  using simulation = await run({ target: 'door', blend: { seconds: secondsFromTicks(1) } })
  let ids = ['door']
  const query = { ground: () => null, sweep: () => null, sight: () => null, areasAt: () => ids }
  const next = () => {
    step(simulation, [])
    return cameraRig3D(simulation, 'rig', query).pose.position3D
  }
  expect(next()).toEqual(end.position3D)
  const id = useCamera3D(simulation, { shot: start, blendTicks: 0 })
  expect(next()).toEqual(start.position3D)
  releaseCamera3D(simulation, id, { blendTicks: 0 })
  expect(next()).toEqual(end.position3D)
  ids = []
  expect(next()).toEqual(start.position3D)
})

test('a nested lamp flickers before switching off and lights immediately when switching on', async () => {
  using simulation = await run()
  const light = simulation.plan.actions.get('light')!
  const finder = simulation.plan.subjects.find(
    (entry): entry is ReturnType<typeof sceneSubjects3D>['finder'] => 'sceneOf' in entry,
  )!
  const lamp = () => finder.sceneOf(simulation)!.objects.find((item) => item.id === 'post/bulb')!
  for (const on of [false, true]) {
    const params = { light: 'bulb', on, flicker: 6, strength: 0.5, colour: on ? '#ffffff' : '#ffaa00' }
    const call = { own: {} }
    for (let tick = 0; tick < 5; tick++) {
      expect(light.run(simulation, params, call)).toBe('running')
      expect(lamp().visible).toBe(true)
      expect(finder.lamp(simulation, 'post/bulb')).toMatchObject({
        lumens: on ? 30 : 60,
        colour: on ? '#ffaa00' : '#ffffff',
      })
      expect(simulation.shared(sceneLighting).flicker.glow).toBeDefined()
      step(simulation, [])
    }
    expect(light.run(simulation, params, call)).toBe('done')
    expect(lamp().visible).toBe(on)
    expect(finder.lamp(simulation, 'post/bulb')).toMatchObject({ lumens: on ? 15 : 30, colour: params.colour })
    expect(simulation.shared(sceneLighting).flicker).toEqual({})
  }
})

test('skipping a fading light finishes the lamp and weather without persisting a flash', async () => {
  const director = createSequenceRunner(createRuleManager(), [
    {
      format: 3,
      kind: 'sequence',
      id: 'night',
      skippable: true,
      steps: [
        { type: 'call', id: 'glow', name: 'light', params: { light: ['lantern'], strength: 2, flicker: 4, ticks: 4 } },
        { type: 'call', id: 'mist', name: 'weather', params: { atmosphere: 'fog', strength: 0.4, ticks: 3 } },
        { type: 'call', id: 'hide', name: 'show', params: { thing: 'door', shown: false } },
      ],
    },
  ])
  using simulation = await run({}, director)
  const finder = simulation.plan.subjects.find(
    (entry): entry is import('@automataframework/core').SceneObjects => 'lamp' in entry,
  )!
  director.start(simulation, 'night')
  step(simulation, [])
  expect(finder.lamp(simulation, 'lantern')).toMatchObject({ lumens: 50 })
  expect(simulation.shared(sceneLighting).flicker.lamp).toBeDefined()
  const saved = structuredClone(serialize(simulation))
  function finish() {
    expect(director.skip(simulation, 'night')).toBe(true)
    expect(finder.lamp(simulation, 'lantern')).toMatchObject({ lumens: 80 })
    expect(simulation.shared(sceneLighting)).toEqual({ weather: { id: 'fog', strength: 0.4 }, flicker: {} })
    return hashState(simulation)
  }
  const hash = finish()
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(finish()).toBe(hash)
})
test('nested camera references name the missing object, camera and rail on their own lines', () => {
  const steps = [{ shot: { object: 'lampp' } }, { camera: 'sidee' }, { rail: { id: 'rout' } }].map((shotRequest) => ({
    type: 'camera3D',
    shot: shotRequest,
  }))
  const film = { steps: [{ type: 'parallel', lanes: [{ steps }] }] }
  cutsceneCheck.locate(film, (pathToField) => 10 + Number(pathToField[5]))
  const room = { id: 'room', objects: [{ id: 'lamp' }, { id: 'side', components: { camera3D: { mode: 'fixed' } } }] }
  const manifest = {
    content: [
      { id: 'film', kind: 'sequence', path: 'film.json' },
      { id: 'room', kind: 'scene3D', path: 'room.json' },
      { id: 'route', kind: 'path3D', path: 'route.json' },
    ],
  } as Parameters<typeof cutsceneCheck.problems>[0]['manifest']
  const issues = cutsceneCheck.problems({ manifest, files: { room, film } })
  expect(issues.map((issue) => issue.line)).toEqual([10, 11, 12])
  expect(issues.map((issue) => issue.fix)).toEqual([
    'Did you mean "lamp"?',
    'Did you mean "side"?',
    'Did you mean "route"?',
  ])
})

test('target sources run in order and fall back to the moving figure and its bind-pose eyes', async () => {
  using simulation = await run()
  const rotation3D = { x: 0, y: 0, z: 0, w: 1 }
  const joint = {
    name: 'head',
    parent: -1,
    rotation3D,
    scale3D: point(1, 1, 1),
    position3D: point(0, 1.75),
    bind: compose(point(0, 1.75)),
    inverseBind: compose(point(0, -1.75)),
  }
  giveFigures(
    new Map([
      [
        'guard',
        {
          id: 'guard',
          model: 'body',
          surface: 'mesh',
          clips: new Map(),
          rig: { joints: [joint] },
          sockets: [{ id: 'eyes', joint: 'head', position3D: point(0, 0.1), rotation3D }],
        },
      ],
    ]),
    hostOf(simulation.entities),
  )
  const actor = spawnFigure(simulation.entities, 'guard', { position3D: point(1) })
  actor.get(figurePose)!.matrices = Array.from(compose(point(0, 10)))
  const calls: number[] = []
  const before = hashState(simulation)
  const remove = addCameraTargetSource(simulation, (_, subject) => {
    expect(subject).toBe(actor)
    calls.push(1)
    return undefined
  })
  const second = addCameraTargetSource(simulation, () => {
    calls.push(2)
    return followTarget(point(3), point(1))
  })
  const third = addCameraTargetSource(simulation, () => {
    calls.push(3)
    return { ...followTarget(point(4), point(1)), eyeHeight: 2 }
  })
  expect(hashState(simulation)).toBe(before)
  useCamera3D(simulation, { target: actor, mode: 'firstPerson' })
  const shot = cameraRig3D(simulation, 'rig')
  expect(calls).toEqual([1, 2])
  expect(shot.pose.position3D.y).toBeCloseTo(1.85)
  expect(shot.pose.yaw).toBeCloseTo(90)
  expect(shot.pose.position3D.x).toBeCloseTo(3.08)
  expect(shot.pose.position3D.z).toBeCloseTo(0)
  remove()
  second()
  expect(resolveTarget(simulation, actor).target.eyeHeight).toBe(2)
  expect(calls).toEqual([1, 2, 3])
  third()
  placeFigure(actor, { position3D: point(1 + secondsFromTicks(1)) })
  const fallback = resolveTarget(simulation, actor, point(1)).target
  expect(fallback.velocity3D.x).toBeCloseTo(1)
  expect(fallback).toMatchObject({ facing3D: point(0, 0, 1), grounded: true, landed: 0, eyeHeight: 1.85 })
  giveFigures(new Map(), hostOf(simulation.entities))
  expect(resolveTarget(simulation, actor).target.eyeHeight).toBeUndefined()
})

test('the default drive keeps its turn through photo mode', async () => {
  using simulation = await run({ format: 4, mode: 'orbit', turns: true, orbit: { pointerSmoothing: false } })
  cameraRig3D(simulation, 'rig')
  const { drives } = simulation.shared(cameraState3D).state
  const initial = drives['']!.camera!
  step(simulation, [{ down: [], sticks: { 'look-mouse': [0.4, -0.2] } }])
  cameraRig3D(simulation, 'rig')
  const turned = structuredClone(drives['']!.camera!)
  expect(turned.yaw).not.toBe(initial.yaw)
  expect(turned.pitch).not.toBe(initial.pitch)
  const photo = useCamera3D(simulation, { mode: 'photo' })
  step(simulation, [])
  expect(cameraRig3D(simulation, 'rig').mode).toBe('photo')
  expect(drives['']?.camera).toEqual(turned)
  releaseCamera3D(simulation, photo, { blendTicks: 0 })
  step(simulation, [])
  expect(cameraRig3D(simulation, 'rig').mode).toBe('orbit')
  const { yaw, pitch, yawTarget, pitchTarget } = turned
  expect(drives['']!.camera).toMatchObject({ yaw, pitch, yawTarget, pitchTarget })
})

test('base figures use their own bind-pose eye heights', async () => {
  using simulation = await run()
  const figures = await loadFigures(
    {
      content: automataBase.map(({ content }) => content),
      assets: automataBase.map(({ asset }) => asset),
    },
    (file) => readFile(join(import.meta.dirname, '../../../../base-figures', file)),
  )
  if (!figures.ok) throw Error(figures.problems[0]!.message)
  giveFigures(figures.value, hostOf(simulation.entities))
  const [boy, girl] = automataBase.map(({ id }) => {
    const actor = spawnFigure(simulation.entities, id)
    return resolveTarget(simulation, actor).target.eyeHeight
  })
  expect(boy).toBeCloseTo(1.617, 2)
  expect(girl).toBeCloseTo(1.501, 2)
  expect(boy!).toBeGreaterThan(girl!)
})

test('the rig upgrades a saved shoulder drive and hands a live turn back across all modes', async () => {
  using simulation = await run({ mode: 'shoulder' })
  cameraRig3D(simulation, 'rig')
  const saved = structuredClone(serialize(simulation))
  const old = (saved.shared!.cameraRig3D as { drives: Record<string, Record<string, unknown>> }).drives['']!
  delete old.camera
  old.shoulder = legacy.shoulder
  expect(restoreState(saved, simulation).ok).toBe(true)
  step(simulation, [])
  cameraRig3D(simulation, 'rig')
  const state = simulation.shared(cameraState3D).state
  const active = () => state.drives[state.active!]!
  expect(active()).not.toHaveProperty('shoulder')
  expect(active().camera!.yaw).toBeCloseTo(legacy.shoulder.yaw)
  const first = useCamera3D(simulation, { mode: 'firstPerson', blendTicks: 0 })
  step(simulation, [{ down: [], sticks: { 'look-mouse': [0.4, -0.2] } }])
  cameraRig3D(simulation, 'rig')
  const facing = active().camera!
  const orbit = useCamera3D(simulation, { mode: 'orbit', blendTicks: 0 })
  for (const [mode, release] of [
    ['orbit', ''],
    ['firstPerson', orbit],
    ['shoulder', first],
  ] as const) {
    if (release) releaseCamera3D(simulation, release, { blendTicks: 0 })
    step(simulation, [])
    cameraRig3D(simulation, 'rig')
    const camera = active().camera!
    expect(camera.mode).toBe(mode)
    expect(camera.yaw).toBeCloseTo(facing.yaw)
    expect(camera.pitch).toBeCloseTo(facing.pitch)
    expect(camera.yawTarget).toBeCloseTo(facing.yawTarget)
    expect(camera.pitchTarget).toBeCloseTo(facing.pitchTarget)
    expect(camera.arm.value).toBe(0)
  }
})

test('a half turn retains a unit direction, interpolated position and lens, and either end mask', () => {
  const from = cameraPose(point(0), point(0, 0, -1), { type: 'perspective', fieldOfView: 50 })
  const to = cameraPose(point(2), point(2, 0, 1), { type: 'perspective', fieldOfView: 70 })
  const mask = { subject: 1, regions: [1], hair: true, headwear: true, pivot3D: point(1), within: 0.35 }
  for (const [a, b] of [
    [{ ...from, mask }, to],
    [from, { ...to, mask }],
  ] as const) {
    const middle = blendPose(a, b, 0.5, false)
    expect(middle.position3D).toEqual(point(1))
    expect(middle.projection).toEqual({ type: 'perspective', fieldOfView: 60 })
    expect(distance3D(middle.position3D, middle.target3D)).toBeCloseTo(1)
    expect(Math.abs(middle.yaw)).toBeCloseTo(90)
    expect(middle.mask).toBe(mask)
    expect(Math.abs(blendPose(a, b, 0.25, true).yaw)).toBeCloseTo(a === to ? 135 : 45)
  }
})

test('rail follow tracks the path parameter with a critically damped two hertz response', async () => {
  using simulation = await run()
  useCamera3D(simulation, { target: 'door', rail: { id: 'route', at: 'follow' } })
  expect(railFollow).toEqual({ frequency: 2, dampingRatio: 1, initialResponse: 0.5 })
  let expected = secondOrderState()
  for (let tick = 0; tick < 12; tick++) {
    step(simulation, [])
    expected = stepSecondOrder(expected, 1, railFollow, secondsFromTicks(1))
    expect(cameraRig3D(simulation, 'rig').pose.position3D.x).toBeCloseTo(expected.value * 4)
  }
})

for (const mode of ['orbit', 'shoulder', 'firstPerson'])
  test(mode + ' eases the lens on entering a widening zone', async () => {
    using simulation = await run({ mode, target: 'door', projection: { type: 'perspective', fieldOfView: 64 } })
    const lens = () => {
      const { projection } = cameraRig3D(simulation, 'rig', {
        areasAt: () => ['wide'],
        ground: () => null,
        sight: () => null,
        sweep: () => null,
      }).pose
      return projection.type === 'perspective' ? projection.fieldOfView : 0
    }
    const base = lens()
    step(simulation, [])
    const second = lens()
    expect(second).toBeGreaterThan(base)
    expect(second).toBeLessThan(base + 6)
    for (let tick = 0; tick < 90; tick++) {
      step(simulation, [])
      lens()
    }
    expect(lens()).toBeCloseTo(base + 6)
  })
