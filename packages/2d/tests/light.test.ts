import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createSequenceRunner } from '../../extensions/src/entries/sequences.ts'
import {
  createEngine,
  createRuleManager,
  hashState,
  createSimulation,
  sceneLighting,
  serialize,
  step,
} from '@automataframework/core'
import { module2D, scene2D } from '../src/index.ts'
import { lightModule2D } from '../src/light/index.ts'

const point = { type: 'point', id: 'torch', colour: '#ff9922', radius: 40 }
const scene = (components: object) => ({
  format: 1,
  kind: 'scene2D',
  id: 'room',
  objects: [{ id: 'wall', components }],
})
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [64, 64],
  languages: ['en'],
  start: 'play',
  assets: [],
  content: [{ kind: 'scene2D', id: 'room', path: 'room.json' }],
}

test('the light entry and its public declarations have no three dependency', () => {
  for (const file of ['index', 'types'])
    expect(readFileSync(new URL('../dist/light/' + file + '.d.ts', import.meta.url), 'utf8')).not.toContain('three')
  const script = `
    import {registerHooks} from 'node:module'
    registerHooks({load(url,context,next) {
      if (url.includes('/three/')) throw Error(url)
      return next(url,context)
    }})
    const {lightModule2D} = await import('@automataframework/2d/light')
    console.log(lightModule2D().name)
  `
  expect(
    execFileSync('node', ['--input-type=module', '-e', script], {
      cwd: new URL('../', import.meta.url),
      encoding: 'utf8',
    }).trim(),
  ).toBe('light2D')
})

test('the module supplies three strict scene components and a fix when absent', async () => {
  const { plan } = await createEngine().add(module2D(), lightModule2D()).build()
  const schema = plan.kinds.get('scene2D')!.schema
  const components = {
    light2D: point,
    groundShadow2D: { anchor: [0.5, 1] },
    tilemapOccluder2D: { tilemap: 'floor', layers: ['wall'], litInside: true },
  }
  expect(schema.parse(scene(components))).toEqual(scene(components))
  for (const [key, value] of Object.entries(components)) {
    const result = scene2D.schema.safeParse(scene({ [key]: value }))
    if (result.success) throw Error('Unexpected component ' + key)
    const issue = result.error.issues[0]!
    expect(scene2D.explain!(issue, scene({ [key]: value }))).toEqual([
      {
        path: ['objects', 0, 'components', key],
        message: 'Nothing in this game reads "' + key + '".',
        fix: 'Add lightModule2D() from "@automataframework/2d/light" or remove this component.',
      },
    ])
  }
  const base = { id: 'sky', colour: '#ABCDEF' }
  const spot = { ...point, type: 'spot', innerAngle: 15, outerAngle: 15, direction: 0 }
  for (const light2D of [
    spot,
    { ...base, type: 'ambient' },
    { ...base, type: 'sun', direction: 90, elevation: 90 },
    {
      ...point,
      flicker: { speed: 1, amount: 0.1, seed: 0 },
      castsShadow: false,
      bands: 1,
      falloff: 'none',
      softness: 0,
      reach: 'scene',
    },
  ])
    expect(schema.parse(scene({ light2D }))).toEqual(scene({ light2D }))
  for (const light2D of [
    { ...point, radius: 0 },
    { ...point, colour: '#fff' },
    { ...point, bands: 1.5 },
    { ...point, height: 0 },
    { ...point, type: 'ambient' },
    { ...spot, outerAngle: 360 },
    { ...spot, outerAngle: 14 },
    { ...spot, innerAngle: -1 },
    { ...base, type: 'sun', direction: 0, elevation: 0 },
  ])
    expect(schema.safeParse(scene({ light2D })).success).toBe(false)
  for (const groundShadow2D of [
    { flatten: 0 },
    { anchor: [1] },
    { contact: 1.1 },
    { opacity: -1 },
    { colour: '#ffffff' },
  ])
    expect(schema.safeParse(scene({ groundShadow2D })).success).toBe(false)
  const polygon = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ]
  expect(scene2D.schema.safeParse(scene({ occluder2D: { polygon, litInside: true, oneWay: true } })).success).toBe(true)
})

const read = async (path: string) =>
  new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene({ light2D: point })))

test('a timed action changes the light by its own id and clears flicker', async () => {
  const { plan, content } = await createEngine()
    .add(module2D({ scene: 'room' }), lightModule2D())
    .build({ read })
  using simulation = createSimulation(plan, content, { seed: 1, players: 1 })
  const action = plan.actions.get('light2D')!
  const params = action.params.parse({ light: 'torch', strength: 0.5, colour: '#ff0000', flicker: 2, ticks: 2 })
  const call = { own: {} }
  expect(serialize(simulation).shared).toBeUndefined()
  expect(action.run(simulation, params, call)).toBe('running')
  expect(simulation.shared(sceneLighting).flicker.torch).toBeDefined()
  expect(serialize(simulation).shared).toMatchObject({
    sceneChanges2D: { wall: { components: { light2D: { intensity: 0.75 } } } },
  })
  step(simulation, [{ down: [], sticks: {} }])
  expect(action.run(simulation, params, call)).toBe('done')
  expect(simulation.shared(sceneLighting).flicker).toEqual({})
  expect(serialize(simulation).shared).toMatchObject({
    sceneChanges2D: { wall: { components: { light2D: { intensity: 0.5, colour: '#ff0000' } } } },
  })
  expect(() => action.run(simulation, { light: 'wall' }, { own: {} })).toThrow('No light named "wall".')
})

test('a sequence keeps the light flickering until its sixth tick', async () => {
  const params = { light: 'torch', flicker: 6, strength: 0.5, colour: '#ff0000' }
  const director = createSequenceRunner(createRuleManager(), [
    { format: 3, kind: 'sequence', id: 'dim', steps: [{ type: 'call', id: 'lamp', name: 'light2D', params }] },
  ])
  const { plan, content } = await createEngine()
    .add(module2D({ scene: 'room' }), lightModule2D(), director)
    .build({ read })
  using game = createSimulation(plan, content, { seed: 8, players: 1 })
  step(game, [])
  director.start(game, 'dim')
  const active = Array.from({ length: 6 }, () => {
    step(game, [{ down: [], sticks: {} }])
    return !!game.shared(sceneLighting).flicker.torch
  })
  expect(active).toEqual([true, true, true, true, true, false])
  expect(serialize(game).shared).toMatchObject({
    sceneChanges2D: { wall: { components: { light2D: { intensity: 0.5, colour: '#ff0000' } } } },
  })
})

async function pauseHashes(lighting: boolean) {
  const director = createSequenceRunner(createRuleManager(), [
    { format: 3, kind: 'sequence', id: 'pause', steps: [{ type: 'wait', id: 'wait', ticks: 3 }] },
  ])
  const engine = createEngine().add(module2D(), director)
  if (lighting) engine.add(lightModule2D())
  const { plan, content } = await engine.build()
  using game = createSimulation(plan, content, { seed: 1, players: 1 })
  director.start(game, 'pause')
  return Array.from({ length: 5 }, () => {
    step(game, [])
    return hashState(game)
  })
}

test('a sequence without a light action saves the same state with or without lighting', async () => {
  expect(await pauseHashes(true)).toEqual(await pauseHashes(false))
})
