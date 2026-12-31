import { createSequenceRunner, type SequenceData } from '../../extensions/src/entries/sequences.ts'
import { registerPathActions } from '../../extensions/src/entries/paths.ts'
import { expect, test } from 'bun:test'
import {
  createEngine,
  sceneLighting,
  createRuleManager,
  type Module,
  type SimulationView,
  createSimulation,
  hashState,
  placeSubject,
  position2D,
  restoreState,
  secondOrderCeiling,
  secondOrderStep,
  secondsFromTicks,
  ticksPerSecond,
  serialize,
  step,
} from '@automataframework/core'
import {
  cameraFacing2D,
  cameraRig2D,
  cameras2D,
  module2D,
  releaseCamera2D,
  scene2D,
  tilemap2D,
  useCamera2D,
} from '../src/index.ts'
import { followSettings } from '../src/camera/follow.ts'
import { shakenCamera } from '../src/camera/shake.ts'
import { between, cameraForFrame, cameraState2D } from '../src/camera/rig.ts'
import { stageUnits } from '../src/camera/projection.ts'

const camera = {
  format: 1,
  kind: 'cameras2D',
  id: 'follow',
  zoom: 1,
  follow: { target: 'runner', stillArea: { width: 8, height: 4 }, smoothTicks: 2 },
  limits: { left: 0, top: 0, width: 100, height: 50 },
  shots: [{ id: 'hill', position2D: { x: 60, y: 40 }, zoom: 3 }],
}
const yard = {
  format: 1,
  kind: 'scene2D',
  id: 'yard',
  objects: [
    { id: 'runner', position2D: { x: 20, y: 10 } },
    {
      id: 'lantern',
      position2D: { x: 5, y: 3 },
      components: {
        light3D: {
          id: 'lamp',
          type: 'point',
          position3D: { x: 0, y: 0, z: 0 },
          range: 3,
          lumens: 40,
          colour: '#ffddbb',
        },
      },
    },
  ],
}
async function run(...modules: Module[]) {
  const entries = [
    camera,
    yard,
    { ...camera, id: 'lantern', follow: { ...camera.follow, target: 'lantern' } },
    ...[0, 1, 4].map((smoothTicks) =>
      Object.assign({}, camera, { id: 'ticks' + smoothTicks, follow: { target: 'runner', smoothTicks } }),
    ),
  ]
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [96, 48],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: entries.map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  }
  const read = async (path: string) =>
    new TextEncoder().encode(
      JSON.stringify(path === 'automata.json' ? manifest : entries.find((entry) => path === entry.id + '.json')),
    )
  const { plan, content } = await createEngine()
    .add(module2D({ scene: 'yard' }), ...modules)
    .build({ read })
  return createSimulation(plan, content, { players: 1, seed: 3 })
}

test('a 2D scene can set weather and flicker a lamp without a 3D module', async () => {
  using game = await run()
  const weather = game.plan.actions.get('weather')!
  const light = game.plan.actions.get('light')!
  expect(weather.run(game, { atmosphere: 'mist' }, { own: {} })).toBe('done')
  const call = { own: {} }
  const params = { light: 'lantern', flicker: 2 }
  expect(light.run(game, params, call)).toBe('running')
  expect(game.shared(sceneLighting).weather).toEqual({ id: 'mist', strength: 1 })
  expect(game.shared(sceneLighting).flicker.lamp).toBeDefined()
  step(game, [])
  expect(light.run(game, params, call)).toBe('done')
  expect(game.shared(sceneLighting).flicker).toEqual({})
})

test('the north-up rig supplies its resolved centre without sharing the saved position', async () => {
  using simulation = await run()
  const hash = hashState(simulation)
  expect(cameraForFrame(simulation as SimulationView, 'follow')).toEqual({ position2D: { x: 20, y: 10 }, zoom: 1 })
  expect(hashState(simulation)).toBe(hash)
  expect(cameraFacing2D(simulation)).toBeUndefined()
  const resolved = cameraRig2D(simulation, 'follow')
  const facing = cameraFacing2D(simulation)
  expect(facing).toEqual({ position2D: { x: 20, y: 10 }, degrees: 0 })
  expect(facing?.position2D).not.toBe(resolved.position2D)
})

test('the camera follows once per tick, respects the still area and clamps its centre', async () => {
  using simulation = await run()
  step(simulation, [])
  expect(serialize(simulation).shared).toBeUndefined()
  const read = () => cameraRig2D(simulation, 'follow').position2D
  expect(read()).toEqual({ x: 20, y: 10 })
  placeSubject(simulation, 'runner', { x: 24, y: 8 })
  step(simulation, [])
  expect(read()).toEqual({ x: 20, y: 10 })
  placeSubject(simulation, 'runner', { x: 40, y: 4 })
  expect(read()).toEqual({ x: 20, y: 10 })
  step(simulation, [])
  expect(read()).toEqual({ x: 20, y: 10 })
  step(simulation, [])
  expect(read().x).toBeCloseTo(28.2)
  expect(read().y).toBeCloseTo(7.9)
  placeSubject(simulation, 'runner', { x: 300, y: -100 })
  let previous = read()
  for (let tick = 0; tick < 40; tick++) {
    step(simulation, [])
    const current = read()
    expect(current.x).toBeGreaterThan(previous.x)
    expect(current.x).toBeLessThan(100)
    expect(current.y).toBeLessThan(previous.y)
    expect(current.y).toBeGreaterThan(0)
    previous = current
  }
  expect(previous.x).toBeCloseTo(100)
  expect(previous.y).toBeCloseTo(0)
})

test('a stationary subject beyond the limits leaves the camera at rest on odd and even ticks', async () => {
  using early = await run()
  using late = await run()
  const games = [early, late]
  for (const game of games) placeSubject(game, 'runner', { x: 300, y: -100 })
  const edge = { x: 100, y: 0 }
  expect(cameraRig2D(early, 'follow').position2D).toEqual(edge)
  // Start one camera a tick later so both saves have the same clock but opposite follow parity.
  for (const game of games) step(game, [])
  expect(cameraRig2D(late, 'follow').position2D).toEqual(edge)
  cameraRig2D(early, 'follow')
  function advance() {
    for (const game of games) {
      step(game, [])
      cameraRig2D(game, 'follow')
    }
    expect(serialize(early)).toEqual(serialize(late))
    expect(hashState(early)).toBe(hashState(late))
  }
  for (let tick = 0; tick < 4; tick++) {
    advance()
    expect(cameraRig2D(early, 'follow').position2D).toEqual(edge)
    expect(early.shared(cameraState2D).rig.follow?.velocity2D).toEqual({ x: 0, y: 0 })
  }
  for (const game of games) placeSubject(game, 'runner', { x: 20, y: 10 })
  for (let tick = 0; tick < 3; tick++) advance()
  expect(cameraRig2D(early, 'follow').position2D.x).toBeLessThan(edge.x)
})

test('follow continues through the outer tenth of the still area and stops inside it', async () => {
  using game = await run()
  const move = (x: number) => {
    placeSubject(game, 'runner', { x, y: 11 })
    step(game, [])
    return cameraRig2D(game, 'follow').position2D
  }
  cameraRig2D(game, 'follow')
  expect(move(24)).toEqual({ x: 20, y: 10 })
  move(24.2)
  const moving = move(23.9)
  expect(moving.x).toBeGreaterThan(20)
  expect(moving.y).toBe(10)
  const inside = move(moving.x + 3.5)
  expect(inside).toEqual(moving)
  expect(move(inside.x + 3.9)).toEqual(inside)
  expect(move(inside.x + 4.1)).toEqual(inside)
  expect(move(inside.x + 4.1).x).toBeGreaterThan(inside.x)
})

test('changing the subject or cutting to a shot discards follow velocity', async () => {
  using game = await run()
  const next = (settings: string) => {
    step(game, [])
    return cameraRig2D(game, settings).position2D
  }
  next('follow')
  placeSubject(game, 'runner', { x: 80, y: 40 })
  next('follow')
  expect(next('lantern')).toEqual({ x: 5, y: 3 })
  expect(next('lantern')).toEqual({ x: 5, y: 3 })
  placeSubject(game, 'lantern', { x: 30, y: 22 })
  next('lantern')
  const shot = useCamera2D(game, { shot: 'hill' })
  expect(next('lantern')).toEqual({ x: 60, y: 40 })
  expect(game.shared(cameraState2D).rig.cut).toBe(true)
  releaseCamera2D(game, shot)
  expect(next('lantern')).toEqual({ x: 30, y: 22 })
  expect(next('lantern')).toEqual({ x: 30, y: 22 })
  expect(game.shared(cameraState2D).rig.cut).toBeUndefined()
})

test('cutting to the same moving subject starts at rest without a still area', async () => {
  using game = await run()
  const next = () => {
    step(game, [])
    return cameraRig2D(game, 'ticks4').position2D
  }
  next()
  placeSubject(game, 'runner', { x: 70, y: 38 })
  next()
  useCamera2D(game, { target: 'runner' })
  expect(next()).toEqual({ x: 70, y: 38 })
  expect(next()).toEqual({ x: 70, y: 38 })
})

test.each([0, 1])('smoothing of %i ticks snaps to the target', async (ticks) => {
  using game = await run()
  cameraRig2D(game, 'ticks' + ticks)
  placeSubject(game, 'runner', { x: 70, y: 38 })
  step(game, [])
  expect(cameraRig2D(game, 'ticks' + ticks).position2D).toEqual({ x: 70, y: 38 })
})

test('four ticks reaches the frequency ceiling without stability clamping', async () => {
  const seconds = secondsFromTicks(1)
  const frequency = secondOrderCeiling(1, seconds)
  const settings = followSettings(4)
  expect(settings).toEqual({ frequency, dampingRatio: 1, initialResponse: 0.5 })
  const rate = 2 * Math.PI * frequency
  expect(secondOrderStep(settings, seconds).stableK2).toBe(1 / (rate * rate))
  expect(followSettings(5.5).frequency).toBe(ticksPerSecond / (Math.PI * 5.5))
  using game = await run()
  cameraRig2D(game, 'ticks4')
  placeSubject(game, 'runner', { x: 40, y: 30 })
  step(game, [])
  expect(cameraRig2D(game, 'ticks4').position2D).toEqual({ x: 20, y: 10 })
  step(game, [])
  expect(cameraRig2D(game, 'ticks4').position2D.x).toBeCloseTo(30)
})

test('two runs and a save during follow give identical hashes every tick', async () => {
  using first = await run()
  using second = await run()
  using loaded = await run()
  function advance(game: typeof first, x: number) {
    placeSubject(game, 'runner', { x, y: 10 })
    step(game, [])
    cameraRig2D(game, 'follow')
    return hashState(game)
  }
  for (const x of [20, 24.2]) expect(advance(first, x)).toBe(advance(second, x))
  const saved = structuredClone(serialize(first))
  expect(restoreState(saved, loaded).ok).toBe(true)
  expect(hashState(loaded)).toBe(hashState(first))
  for (const x of [23.9, 24, 21, 40, 50, 45, 16]) {
    const hash = advance(first, x)
    expect(advance(second, x)).toBe(hash)
    expect(advance(loaded, x)).toBe(hash)
  }
})

test('a saved pose without follow state resumes at rest and a legacy straight blend finishes on time', async () => {
  using game = await run()
  step(game, [])
  const saved = structuredClone(serialize(game))
  const current = { position2D: { x: 18, y: 10 }, zoom: 1 }
  saved.shared = { ...saved.shared, cameraRig2D: { next: 0, shots: [], active: '', tick: 1, current } }
  expect(restoreState(saved, game).ok).toBe(true)
  step(game, [])
  expect(cameraRig2D(game, 'follow')).toEqual(current)
  placeSubject(game, 'runner', { x: 40, y: 10 })
  step(game, [])
  cameraRig2D(game, 'follow')
  step(game, [])
  expect(cameraRig2D(game, 'follow').position2D.x).toBeGreaterThan(18)

  saved.shared.cameraRig2D = {
    next: 1,
    shots: [{ id: '1', request: { shot: 'hill' } }],
    active: '1',
    tick: 1,
    current: { position2D: { x: 30, y: 17.5 }, zoom: 1.5 },
    blend: { from: { position2D: { x: 20, y: 10 }, zoom: 1 }, start: 1, ticks: 4, straight: true },
  }
  expect(restoreState(saved, game).ok).toBe(true)
  for (const zoom of [1.5, 2, 2.5, 3]) {
    expect(cameraRig2D(game, 'follow').zoom).toBe(zoom)
    step(game, [])
  }
  expect(serialize(game).shared?.cameraRig2D).not.toHaveProperty('blend')
})

test('a saved blend resumes on the same tick and hands back to the newest winning request', async () => {
  using simulation = await run()
  const next = () => {
    step(simulation, [])
    return cameraRig2D(simulation, 'follow')
  }
  next()
  const target = simulation.spawn(position2D({ x: 12, y: 30 }))
  const first = useCamera2D(simulation, { target, priority: 1 })
  const shot = useCamera2D(simulation, { shot: 'hill', blendTicks: 4, priority: 1 })
  const lower = useCamera2D(simulation, { shot: { position2D: { x: 90, y: 50 }, zoom: 5 } })
  expect(next().zoom).toBe(1.3125)
  releaseCamera2D(simulation, lower)
  expect(next()).toEqual({ position2D: { x: 40, y: 25 }, zoom: 2 })
  const saved = structuredClone(serialize(simulation))
  function finish() {
    expect(next().zoom).toBe(2.6875)
    expect(next().zoom).toBe(3)
    releaseCamera2D(simulation, shot, { blendTicks: 2, ease: 'straight' })
    expect(next()).toEqual({ position2D: { x: 36, y: 35 }, zoom: 2 })
    expect(next().position2D).toEqual({ x: 12, y: 30 })
    releaseCamera2D(simulation, first)
    expect(next().position2D).toEqual({ x: 20, y: 10 })
    return hashState(simulation)
  }
  const hash = finish()
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(finish()).toBe(hash)
})

test('a saved shot with a destroyed target holds its pose instead of following the default runner', async () => {
  using game = await run()
  const target = game.spawn(position2D({ x: 12, y: 30 }))
  useCamera2D(game, { target })
  expect(cameraRig2D(game, 'follow').position2D).toEqual({ x: 12, y: 30 })
  target.destroy()
  const saved = structuredClone(serialize(game))
  expect(saved.shared?.cameraRig2D).toMatchObject({ shots: [{ request: { target: -1 } }] })
  expect(restoreState(saved, game).ok).toBe(true)
  for (let tick = 0; tick < 3; tick++) {
    step(game, [])
    expect(cameraRig2D(game, 'follow').position2D).toEqual({ x: 12, y: 30 })
  }
})

test('stage pixels map to world units and back with y inverted and independent depth', () => {
  for (const density of [1, 2.5, 32]) {
    const stage = stageUnits(density)
    const at = { x: 160, y: -80 }
    const point = stage.stageToWorld(at, -4)
    expect(point).toEqual({ x: 160 / density, y: 80 / density, z: -4 })
    expect(stage.worldToStage(point)).toEqual(at)
  }
  for (const pixelsPerUnit of [0, -1, Infinity, NaN]) expect(() => module2D({ pixelsPerUnit })).toThrow()
})

const accepts = (blocks: object) =>
  tilemap2D.schema.safeParse({
    format: 1,
    id: 'park',
    kind: 'tilemap2D',
    tiles: 'grass',
    tileSize: 8,
    solid: { 1: 'one-way' },
    layers: [{ id: 'ground', blocks }],
  }).success

test('camera, plane and map files reject ambiguous names, invalid ranges and malformed blocks', () => {
  const plane = { id: 'sky', parallax: 0, haze: 0.5, castsShadow: false, receivesLight: false }
  expect(scene2D.schema.safeParse({ ...yard, planes: [plane], hazeColour: '#aaccee' }).success).toBe(true)
  expect(scene2D.schema.safeParse({ ...yard, planes: [plane, plane] }).success).toBe(false)
  expect(scene2D.schema.safeParse({ ...yard, planes: [{ ...plane, haze: 1.1 }] }).success).toBe(false)
  expect(cameras2D.schema.safeParse({ ...camera, zoom: 0 }).success).toBe(false)
  expect(cameras2D.schema.safeParse({ ...camera, shots: [...camera.shots, ...camera.shots] }).success).toBe(false)
  const cells = Array(1024).fill(0)
  expect(accepts({ '-1,0': cells })).toBe(true)
  expect(accepts({ '3,2': cells.slice(1) })).toBe(false)
  expect(accepts({ '0,0': [-1, ...cells.slice(1)] })).toBe(false)
  expect(accepts({ here: cells })).toBe(false)
})

test('a 2D sequence releases its shot with a cut at the end', async () => {
  const director = createSequenceRunner(createRuleManager(), [
    {
      format: 3,
      kind: 'sequence',
      id: 'view',
      steps: [{ type: 'camera2D', id: 'up', shot: { shot: 'hill', blendTicks: 0 }, ticks: 2 }],
    },
  ])
  using simulation = await run(director)
  const next = () => {
    step(simulation, [])
    return cameraRig2D(simulation, 'follow').position2D
  }
  const before = next()
  director.start(simulation, 'view')
  expect(next()).toEqual({ x: 60, y: 40 })
  expect(next()).toEqual({ x: 60, y: 40 })
  expect(next()).toEqual(before)
})

test('skipping a timed door step opens the matching route', async () => {
  const blockers = { version: 0, closed: { runner: true } }
  const manager = createRuleManager<SequenceData>()
  registerPathActions(manager, () => blockers)
  const director = createSequenceRunner(manager, [
    {
      format: 3,
      kind: 'sequence',
      id: 'gate',
      skippable: true,
      steps: [{ id: 'unlock', type: 'call', name: 'door', params: { door: 'runner', open: true, ticks: 8 } }],
    },
  ])
  using game = await run(director)
  director.start(game, 'gate')
  step(game, [])
  expect(blockers.closed.runner).toBe(true)
  expect(director.skip(game, 'gate')).toBe(true)
  expect(blockers.closed.runner).toBe(false)
})

test('the rig keeps wide and tall views inside the level and centres oversized axes', async () => {
  using game = await run()
  placeSubject(game, 'runner', { x: 300, y: -100 })
  for (const [width, height, x, y] of [
    [80, 10, 60, 5],
    [10, 40, 95, 20],
    [120, 20, 50, 10],
    [150, 90, 50, 25],
  ] as const) {
    step(game, [])
    expect(cameraRig2D(game, 'ticks0', { width, height }).position2D).toEqual({ x, y })
    expect(cameraFacing2D(game)?.position2D).toEqual({ x, y })
  }
})

test('the rig ignores invalid viewport dimensions independently', async () => {
  using game = await run()
  placeSubject(game, 'runner', { x: 300, y: -100 })
  for (const size of [-20, NaN, Infinity, -Infinity, 0]) {
    step(game, [])
    expect(cameraRig2D(game, 'ticks0', { width: size, height: 10 }).position2D).toEqual({ x: 100, y: 5 })
    step(game, [])
    expect(cameraRig2D(game, 'ticks0', { width: 10, height: size }).position2D).toEqual({ x: 95, y: 0 })
  }
})

test('a viewport uses the shot zoom even after a centre-only resolution in the same tick', async () => {
  using game = await run()
  useCamera2D(game, { shot: { position2D: { x: 0, y: 50 }, zoom: 2 } })
  expect(cameraRig2D(game, 'follow').position2D).toEqual({ x: 0, y: 50 })
  expect(cameraRig2D(game, 'follow', { width: 80, height: 40 }).position2D).toEqual({ x: 20, y: 40 })
})

test('camera shake stays inside the viewport limits after frame interpolation', async () => {
  using game = await run()
  const view = { width: 60, height: 30 }
  const shot = cameraRig2D(game, 'follow', view)
  const current = cameraForFrame(game as SimulationView, 'follow')!
  const frame = between(shot, current, 0.5)
  const shake = { across: -1, up: 1, roll: 0, kick2D: { x: 0, y: 0 }, amount: 1 }
  expect(shakenCamera(frame, shake, camera.limits).position2D).toEqual({ x: 30, y: 15 })
})
