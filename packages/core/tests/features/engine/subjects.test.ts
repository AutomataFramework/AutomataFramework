import { expect, test } from 'bun:test'
import {
  type Entity,
  type GameDefinition,
  type Simulation,
  type SimulationView,
  createSimulation,
  defineGame,
  engineFor,
  findSubject,
  placeSubject,
  position2D,
  restoreState,
  serialize,
  shared,
  subjectName,
  trait,
} from '../../../src/index.ts'

const yard = shared('yard', {
  player: { x: 1, y: 2 },
  guard: { position2D: { x: 3, y: 4 } },
  bird: { position3D: { x: 5, y: 6, z: 7 } },
  lamps: [{ x: 8, y: 9 }],
  wind: { strength: 1 },
})
const arena = shared('arena', { player: { x: 0, y: 0 } })
const hero = trait('hero', { player: 0 })

async function running<GameState>(game: GameDefinition<GameState>, players = 1) {
  const { plan, content } = await engineFor(game).build()
  return createSimulation(plan, content, { players, seed: 5 })
}

test('a path finds an object in a shared thing, whichever way it writes its place', async () => {
  using simulation = await running(defineGame({ shared: [yard] }))
  expect(findSubject(simulation, 'yard.player')).toEqual({ key: 'yard.player', place: { x: 1, y: 2 }, player: 0 })
  expect(findSubject(simulation, 'yard.guard')).toEqual({ key: 'yard.guard', place: { x: 3, y: 4 } })
  expect(findSubject(simulation, 'yard.bird')?.place).toEqual({ x: 5, y: 6, z: 7 })
  expect(findSubject(simulation, 'yard.lamps.0')?.place).toEqual({ x: 8, y: 9 })
  for (const nobody of ['yard.wind', 'yard.nobody', 'yard.toString', 'field.guard', 'guard'])
    expect(findSubject(simulation, nobody)).toBeUndefined()
})

test('the word player means the one shared thing that has a player', async () => {
  using simulation = await running(defineGame({ shared: [yard] }))
  const found = findSubject(simulation, 'player')
  expect(found).toEqual({ key: 'yard.player', place: { x: 1, y: 2 }, player: 0 })
  expect(found?.key).toBe(findSubject(simulation, 'yard.player')!.key)
  placeSubject(simulation, 'player', { x: 30, y: 40 })
  expect(simulation.shared(yard).player).toEqual({ x: 30, y: 40 })
  expect(findSubject(simulation, 'player', 1)).toBeUndefined()
})

test('two shared things with a player ask for the player line, which settles it', async () => {
  using unclear = await running(defineGame({ shared: [yard, arena] }))
  expect(() => findSubject(unclear, 'player')).toThrow("such as `player: 'yard.player'` in `defineGame`")
  expect(findSubject(unclear, 'yard.guard')?.player).toBeUndefined()
  using clear = await running(defineGame({ shared: [yard, arena], player: 'arena.player' }))
  expect(findSubject(clear, 'player')?.key).toBe('arena.player')
  expect(findSubject(clear, 'yard.player')?.player).toBeUndefined()
})

test('an entity is found by its name, and is the player when nothing shared is', async () => {
  using simulation = await running(defineGame({ traits: [] }))
  expect(findSubject(simulation, 'player')).toBeUndefined()
  expect(() => placeSubject(simulation, 'player', { x: 0, y: 0 })).toThrow('Add a line such as')
  const entity = simulation.spawn(position2D({ x: 5, y: 6 }), subjectName({ name: 'player' }))
  expect(findSubject(simulation, 'player')).toEqual({
    key: 'entity:name:player',
    place: { x: 5, y: 6 },
    entity,
    player: 0,
  })
  placeSubject(simulation, entity, { x: 7, y: 8 })
  expect(entity.get(position2D)).toEqual({ x: 7, y: 8 })
  expect(() => placeSubject(simulation, entity, { x: 7, y: 8, z: 9 })).toThrow('stands at x, y')
  expect(() => placeSubject(simulation, simulation.spawn(), { x: 0, y: 0 })).toThrow('no position2D')
  simulation.spawn(position2D, subjectName({ name: 'player' }))
  expect(() => findSubject(simulation, 'player')).toThrow('2 entities are called "player"')
})

const heroOf = (simulation: Pick<SimulationView, 'query'>, player: number): Entity | undefined =>
  simulation.query(hero).find((entity) => entity.get(hero)!.player === player)

test('with two players a function says whose thing is meant, and the keys stay the same after a load', async () => {
  const game = defineGame({
    traits: [hero],
    player: heroOf,
    start(_, simulation: Simulation) {
      simulation.spawn(hero({ player: 1 }), position2D({ x: 1, y: 1 }))
      simulation.spawn(hero({ player: 0 }), position2D({ x: 2, y: 2 }), subjectName({ name: 'east-guard' }))
      return {}
    },
  })
  using simulation = await running(game, 2)
  const keys = () => [0, 1, undefined].map((player) => findSubject(simulation, 'player', player)?.key)
  const before = keys()
  expect(before).toEqual(['entity:name:east-guard', 'entity:#0', 'entity:name:east-guard'])
  expect(findSubject(simulation, 'east-guard')?.player).toBe(0)
  expect(findSubject(simulation, heroOf(simulation, 1)!)?.player).toBe(1)
  placeSubject(simulation, 'player', { x: 9, y: 9 }, 1)
  const saved = serialize(simulation)
  simulation.spawn(hero({ player: 2 }))
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(keys()).toEqual(before)
  expect(findSubject(simulation, 'player', 1)?.place).toEqual({ x: 9, y: 9 })
})

test('a name that looks like a number is not the key of an entity without a name', async () => {
  using simulation = await running(defineGame({}))
  const nameless = simulation.spawn(position2D)
  simulation.spawn(position2D, subjectName({ name: '#0' }))
  expect(findSubject(simulation, nameless)?.key).toBe('entity:#0')
  expect(findSubject(simulation, '#0')?.key).toBe('entity:name:#0')
})

test('a player function may look up other names, and may name nobody', async () => {
  const game = defineGame({
    shared: [yard],
    player: (simulation: SimulationView, player: number) =>
      player === 1 && findSubject(simulation, 'yard.guard') ? 'yard.guard' : undefined,
  })
  using simulation = await running(game, 2)
  expect(findSubject(simulation, 'player')).toEqual({ key: 'yard.guard', place: { x: 3, y: 4 }, player: 1 })
  expect(findSubject(simulation, 'player', 0)).toBeUndefined()
  expect(findSubject(simulation, 'yard.guard')?.player).toBe(1)
})

test('modules may find names of their own after the entities, and only one player line is taken', async () => {
  const places = { lever: { x: 1, y: 1 } }
  const finder = {
    find: (_: SimulationView, name: string) =>
      name === 'lever' ? { key: 'scene/lever', place: { ...places.lever } } : undefined,
    place: (_: Simulation, _name: string, place: { x: number; y: number }) => void (places.lever = place),
  }
  const scene = {
    name: 'scene',
    build: (engine: { subjects(one: typeof finder): unknown }) => void engine.subjects(finder),
  }
  using simulation = await running(defineGame({ modules: [scene] }))
  placeSubject(simulation, 'lever', { x: 6, y: 6 })
  expect(findSubject(simulation, 'lever')).toEqual({ key: 'scene/lever', place: { x: 6, y: 6 } })
  simulation.spawn(position2D, subjectName({ name: 'lever' }))
  expect(findSubject(simulation, 'lever')?.key).toBe('entity:name:lever')
  expect(() => engineFor(defineGame({ player: 'yard.player' })).player('yard.guard')).toThrow('already has a player')
})
