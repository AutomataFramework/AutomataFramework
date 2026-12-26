import { expect, test } from 'bun:test'
import {
  createSimulation,
  defineGame,
  engineFor,
  findSubject,
  hashState,
  placeSubject,
  position2D,
  restoreState,
  serialize,
  shared,
  subjectName,
} from '@automataframework/core'
import { type ModuleOptions2D, changeObject2D, module2D, placeOf2D, scene2D } from '../src/index.ts'

const objects = [
  { id: 'player', position2D: { x: 20, y: 30 } },
  { id: 'coin', position2D: { x: 260, y: 20 } },
  { id: 'coin-2', position2D: { x: 260, y: 140 } },
  { id: 'sign' },
]
const yard = { format: 1, id: 'yard', kind: 'scene2D', objects } as const
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  content: [{ id: 'yard', kind: 'scene2D', path: 'content/yard.json' }],
  assets: [],
}

async function running(options: ModuleOptions2D = { scene: 'yard' }, more = {}, scene: object = yard) {
  const game = defineGame({ modules: [module2D(options)], ...more })
  const read = async (path: string) =>
    new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene))
  const { plan, content } = await engineFor(game).build({ read })
  return createSimulation(plan, content, { players: 1, seed: 5 })
}

test('placeOf2D says where a thing stands in the file, and names the closest ones when there is none', async () => {
  using simulation = await running()
  const scene = simulation.content(scene2D, 'yard')
  const place = placeOf2D(scene, 'coin')
  expect(place).toEqual({ x: 260, y: 20 })
  place.x = 0
  expect(placeOf2D(scene, 'coin').x).toBe(260)
  expect(placeOf2D(scene, 'sign')).toEqual({ x: 0, y: 0 })
  expect(() => placeOf2D(scene, 'coim')).toThrow('The scene "yard" has nothing called "coim". Closest names: "coin".')
  expect(() => placeOf2D({ ...scene, objects: [] }, 'coin')).toThrow(/has nothing called "coin"\.$/)
})

test('a thing of the 2D scene is found and moved by its name, and the move is saved', async () => {
  using simulation = await running()
  expect(findSubject(simulation, 'coin')).toEqual({ key: 'scene2D:yard/coin', place: { x: 260, y: 20 } })
  expect(findSubject(simulation, 'nobody')).toBeUndefined()
  const before = structuredClone(serialize(simulation))
  expect(before.shared).toBeUndefined()

  placeSubject(simulation, 'coin', { x: 5, y: 6 })
  changeObject2D(simulation, 'coin-2', { position2D: { x: 7, y: 8 } })
  expect(findSubject(simulation, 'coin')?.place).toEqual({ x: 5, y: 6 })
  expect(findSubject(simulation, 'coin-2')?.place).toEqual({ x: 7, y: 8 })
  expect(placeOf2D(simulation.content(scene2D, 'yard'), 'coin')).toEqual({ x: 260, y: 20 })
  expect(() => placeSubject(simulation, 'coin', { x: 1, y: 2, z: 3 })).toThrow('stands in 2D')
  expect(() => changeObject2D(simulation, 'coim', {})).toThrow('Closest names: "coin".')

  const saved = structuredClone(serialize(simulation))
  const hash = hashState(simulation.state)
  placeSubject(simulation, 'coin', { x: 0, y: 0 })
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(findSubject(simulation, 'coin')?.place).toEqual({ x: 5, y: 6 })
  expect(hashState(simulation.state)).toBe(hash)
  expect(restoreState(before, simulation).ok).toBe(true)
  expect(findSubject(simulation, 'coin')?.place).toEqual({ x: 260, y: 20 })
})

test("the game's own player and entities come before things of the 2D scene", async () => {
  const mine = shared('mine', { player: { x: 1, y: 2 } })
  using simulation = await running({ scene: 'yard' }, { shared: [mine] })
  expect(findSubject(simulation, 'player')).toEqual({ key: 'mine.player', place: { x: 1, y: 2 }, player: 0 })
  const coin = simulation.spawn(position2D, subjectName({ name: 'coin' }))
  expect(findSubject(simulation, 'coin')?.entity).toBe(coin)
  using plain = await running()
  expect(findSubject(plain, 'player')).toEqual({ key: 'scene2D:yard/player', place: { x: 20, y: 30 }, player: 0 })
})

test('without a scene in module2D the file can be read, and changing it says what to add', async () => {
  using simulation = await running({})
  expect(placeOf2D(simulation.content(scene2D, 'yard'), 'coin').x).toBe(260)
  expect(findSubject(simulation, 'coin')).toBeUndefined()
  expect(() => changeObject2D(simulation, 'coin', {})).toThrow("module2D({ scene: 'yard' })")
})

test('a scene file with a wrong field or two things of one name is refused', async () => {
  const wrong = [
    { ...yard, planes: [{ id: 'sky' }] },
    { ...yard, objects: [{ id: 'coin', position: { x: 1, y: 2 } }] },
    { ...yard, objects: [{ id: 'coin', position2D: { x: 1 } }] },
    { ...yard, objects: [{ id: 'Gold Coin' }] },
    { ...yard, objects: [{ id: 'coin' }, { id: 'coin' }] },
  ]
  expect(scene2D.schema.safeParse(yard).success).toBe(true)
  for (const scene of wrong) expect(scene2D.schema.safeParse(scene).success).toBe(false)
  expect(running({}, {}, wrong.at(-1))).rejects.toThrow('Two things are called "coin"')
})

test('a scene keeps its light and filter settings and each step has a unique id', () => {
  const snap = { id: 'ink', name: 'paletteSnap', settings: { palette: 'dusk' }, on: false }
  const light = { type: 'sun', id: 'sky', direction3D: { x: 0, y: 0, z: 1 }, colour: '#ffffff', lux: 20000 }
  const scene = {
    ...yard,
    atmosphere: 'sunset',
    filters: [snap],
    objects: [{ id: 'sun', components: { light3D: light } }],
  }
  expect(scene2D.schema.parse(scene)).toEqual(scene)
  expect(scene2D.schema.safeParse({ ...scene, filters: [snap, snap] }).success).toBe(false)
})
