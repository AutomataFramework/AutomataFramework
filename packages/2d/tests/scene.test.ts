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
  step,
  swapContent,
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

const garden = (x: number) => ({
  ...yard,
  prefabs: {
    flower: {
      objects: [
        {
          id: 'bud',
          position2D: { x, y: 2 },
          tags: ['pink'],
          components: { shape2D: { kind: 'circle', radius: 3, colour: '#ff0099' } },
        },
      ],
    },
    pot: {
      objects: [
        {
          id: 'plant',
          prefab: 'flower',
          overrides: { bud: { position2D: { y: 3 }, components: { shape2D: { radius: 4 } } } },
        },
      ],
    },
  },
  objects: [
    {
      id: 'left',
      prefab: 'pot',
      parent: 'rack',
      overrides: {
        'plant/bud': { position2D: { y: 4 }, tags: ['blue'], components: { shape2D: { colour: '#0000ff' } } },
      },
    },
    { id: 'right', prefab: 'pot' },
    { id: 'rack', position2D: { x: 30, y: 10 }, rotation: 90, scale: 2 },
  ],
})

test('a one-axis override starts the omitted axis at zero before the parent transform', async () => {
  using simulation = await running(
    { scene: 'yard' },
    {},
    {
      ...yard,
      prefabs: { lamp: { objects: [{ id: 'bulb' }] } },
      objects: [
        {
          id: 'post',
          position2D: { x: 12, y: 20 },
          scale: 3,
          prefab: 'lamp',
          overrides: { bulb: { position2D: { y: -2 } } },
        },
      ],
    },
  )
  expect(findSubject(simulation, 'post/bulb')?.place).toEqual({ x: 12, y: 14 })
})

test('a live prefab edit reaches both copies and keeps nested overrides and run changes', async () => {
  using simulation = await running({ scene: 'yard' }, {}, garden(5))
  const places = () => ['left/plant/bud', 'right/plant/bud'].map((name) => findSubject(simulation, name)?.place)
  expect(places()).toEqual([
    { x: 22, y: 20 },
    { x: 5, y: 3 },
  ])
  step(simulation, [])
  changeObject2D(simulation, 'rack', { position2D: { x: 40, y: 20 } })
  const reload = async (scene: object) => {
    const read = async (path: string) =>
      new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene))
    const built = await engineFor(defineGame({ modules: [module2D({ scene: 'yard' })] })).build({ read })
    swapContent(simulation, built.content)
  }
  await reload(garden(8))
  expect(places()).toEqual([
    { x: 32, y: 36 },
    { x: 8, y: 3 },
  ])
  await reload({ ...garden(8), hazeColour: '#ffffff' })
  expect(places()).toEqual([
    { x: 32, y: 36 },
    { x: 8, y: 3 },
  ])
  placeSubject(simulation, 'left/plant/bud', { x: 50, y: 24 })
  expect(places()).toEqual([
    { x: 50, y: 24 },
    { x: 8, y: 3 },
  ])
  expect(() => placeOf2D(simulation.content(scene2D, 'yard'), 'left/plant/bug')).toThrow('left/plant/bud')
})

test('rolling back and replaying a change to one copy gives the same hash', async () => {
  using simulation = await running({ scene: 'yard' }, {}, garden(5))
  const before = structuredClone(serialize(simulation))
  function play() {
    step(simulation, [])
    changeObject2D(simulation, 'left/plant/bud', { position2D: { x: 2, y: 3 }, components: { shape2D: { radius: 7 } } })
    changeObject2D(simulation, 'left/plant/bud', { components: { shape2D: { colour: '#ffffff' } } })
    step(simulation, [])
    expect(findSubject(simulation, 'left/plant/bud')?.place).toEqual({ x: 24, y: 14 })
    expect(findSubject(simulation, 'right/plant/bud')?.place).toEqual({ x: 5, y: 3 })
    return hashState(simulation)
  }
  const after = play()
  expect(restoreState(before, simulation).ok).toBe(true)
  expect(hashState(simulation)).not.toBe(after)
  expect(play()).toBe(after)
})

test('invalid parent, prefab and override paths fail before drawing', () => {
  const source = garden(5)
  const bad = [
    { id: 'a', parent: 'absent' },
    { id: 'a', parent: 'a' },
    { id: 'a', prefab: 'missing' },
    { id: 'a', prefab: 'pot', overrides: { unknown: { visible: true } } },
    { id: 'a', prefab: 'pot', overrides: { 'plant/bud': { components: { label2D: { size: 12 } } } } },
    { id: 'a', overrides: {} },
    { id: 'a', components: { area2D: { kind: 'danger', amount: -1 } } },
    { id: 'a', components: { sprite2D: { picture: 'coin', pivot: [2, 0] } } },
  ]
  for (const object of bad) expect(scene2D.schema.safeParse({ ...source, objects: [object] }).success).toBe(false)
  const loop = { objects: [{ id: 'tree', prefab: 'tree' }] }
  expect(scene2D.schema.safeParse({ ...yard, prefabs: { tree: loop } }).success).toBe(false)
})

test('the Studio inspector accepts every sprite option, labels, clips and sized areas', () => {
  const sprite2D = {
    picture: 'leaf',
    frame: 2,
    pivot: [0, 1],
    flipX: true,
    flipY: true,
    colour: '#ffaaff',
    alpha: 0.25,
    pixelsPerUnit: 4,
    filter: 'linear',
    cutout: 0.1,
    order: 2,
    shader: 'wind',
    params: { gain: 1 },
    shading: 'lit',
    material: 'gloss',
    normalMap: 'leaf-normal',
    castsShadow: true,
    owner: 9,
    rotation: 30,
    scale: 4,
  }
  const components = {
    sprite2D,
    clip2D: { clip: 'wave' },
    label2D: { text: 'Briar' },
    area2D: { kind: 'danger', amount: 3, fair: 0.8, size2D: { x: 2, y: 4 } },
  }
  const file = { ...yard, objects: [{ id: 'leaf', components }] }
  expect(scene2D.schema.parse(file)).toEqual(file)
})

test('a group, a back buffer and a shadow reject invalid scene values', () => {
  for (const components of [
    { group2D: { opacity: 1.1 } },
    { group2D: { margin: -1 } },
    { backBuffer2D: { area: { left: 0, top: 0, width: 1, height: 0 } } },
    {
      occluder2D: {
        polygon: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      },
    },
  ])
    expect(scene2D.schema.safeParse({ ...yard, objects: [{ id: 'pool', components }] }).success).toBe(false)
})
