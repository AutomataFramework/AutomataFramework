import { createSequenceRunner, type SequenceData } from '../../extensions/src/entries/sequences.ts'
import { registerPathActions } from '../../extensions/src/entries/paths.ts'
import { expect, test } from 'bun:test'
import {
  createEngine,
  sceneLighting,
  createRuleManager,
  type Module,
  createSimulation,
  hashState,
  placeSubject,
  position2D,
  restoreState,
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
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [96, 48],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [camera, yard].map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  }
  const read = async (path: string) =>
    new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : path === 'yard.json' ? yard : camera))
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
  expect(read()).toEqual({ x: 28, y: 8 })
  placeSubject(simulation, 'runner', { x: 300, y: -100 })
  step(simulation, [])
  expect(read()).toEqual({ x: 100, y: 0 })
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
