import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Inputs, hashState, position2D, restoreState, serialize, simulationOf } from '@automataframework/core'
import { type FoundFile, foundCount } from '@automataframework/extensions/journal'
import { savePoint } from '@automataframework/extensions/levels'
import { mapFiles } from '../art/maps.ts'
import { enterLevel } from '../src/furnish.ts'
import { placeKeeper } from '../src/keeper.ts'
import { levels } from '../src/levels.ts'
import { type Play, keeperOf, page, pearl } from '../src/things.ts'
import { homeTicks, pearlTotal } from '../src/voyage.ts'
import { type Table, goHome, press, setOut, setOutIn } from './play.ts'
import { follow, pause, routes } from './routes.ts'

const still = press(0)
afterEach(goHome)
const place = (table: Table) => keeperOf(table.simulation)!.get(position2D)!

async function wholeVoyage() {
  const table = await setOut()
  table.run(...pause)
  const left = levels.filter(({ id }) => follow(table, routes[id]!)).map(({ id }) => id)
  table.run(homeTicks + 10, still)
  return { table, left }
}

test('a coded player gets through all six levels and wins, the same way every time', async () => {
  const [first, second] = [await wholeVoyage(), await wholeVoyage()]
  expect(first.left).toEqual(levels.map(({ id }) => id))
  expect(first.table.state.outcome).toBe('win')
  expect(hashState(first.table.state)).toBe(hashState(second.table.state))
})

test('a voyage saved halfway goes on exactly as it would have', async () => {
  const table = await setOut()
  table.run(...pause)
  follow(table, routes.harbour!)
  const saved = structuredClone(serialize(table.state))
  follow(table, routes.crabs!)
  const straight = hashState(table.state)
  const back = restoreState(saved, table.host)
  if (!back.ok) throw Error(back.missing)
  table.state = back.state
  table.simulation = simulationOf(table.host) as Play
  follow(table, routes.crabs!)
  expect(hashState(table.state)).toBe(straight as string)
})

test('the last level catches a keeper who stands still, and the voyage ends when the flags run out', async () => {
  const table = await setOutIn('undertow')
  const { game } = table.simulation
  expect(game.flags).toBe(3)
  table.run(1200, still)
  expect(game.life.deaths).toBeGreaterThan(0)
  expect(game.flags).toBeLessThan(3)
  table.run(6000, still)
  expect(game.flags).toBe(0)
  expect(table.state.outcome).toBe('lose')
})

test('a lamp mends every heart and is where the keeper comes back', async () => {
  const table = await setOutIn('harbour')
  const { game, entities } = table.simulation
  const [lamp] = entities.query(savePoint, position2D)
  const at = { ...lamp!.get(position2D)! }
  game.life.health.now = 1
  placeKeeper(table.simulation, keeperOf(table.simulation)!, at)
  table.run(5, still)
  expect(game.life.health.now).toBe(game.life.health.most)
  expect(game.life.respawn).toEqual({ level: 'harbour', position2D: at })
})

test('the sea state picked on the menu sets the hearts and the flags', async () => {
  const most: Record<string, number[]> = {}
  const pickOne = async (level: string) => {
    const table = await setOut()
    const pick: Inputs = [{ ...still[0]!, commands: [{ name: 'difficulty.set', params: { level } }] }]
    table.run(1, pick)
    const { game } = table.simulation
    most[level] = [game.life.health.now, game.flags]
  }
  await Promise.all(['calm', 'keen', 'storm'].map(pickOne))
  expect(most).toEqual({ calm: [6, 9], keen: [4, 3], storm: [2, 1] })
})

test('every pearl and every page of the log can be picked up once', async () => {
  let pages = 0
  let pearls = 0
  const table = await setOutIn('harbour')
  const { game } = table.simulation
  const log = table.simulation.content<FoundFile>('found', 'log')
  for (const { id } of levels) {
    game.levels.now = id
    enterLevel(
      table.simulation,
      levels.find((level) => level.id === id)!,
    )
    for (const kind of [pearl, page])
      for (const entity of table.simulation.query(kind, position2D)) {
        if (kind === pearl) pearls += 1
        else pages += 1
        game.life.health.now = game.life.health.most
        placeKeeper(table.simulation, keeperOf(table.simulation)!, { ...entity.get(position2D)! })
        table.run(2, still)
      }
  }
  expect([pearls, pages]).toEqual([pearlTotal, levels.length])
  expect(new Set(game.pearls).size).toBe(pearlTotal)
  expect(foundCount(log, game.rules)).toMatchObject({ found: levels.length })
})

test('the level files are the ones the maps make', () => {
  for (const [path, body] of Object.entries(mapFiles()))
    expect(readFileSync(join(import.meta.dirname, '../public', path), 'utf8')).toBe(body)
})

test('the keeper starts each level on dry ground', async () => {
  for (const table of await Promise.all(levels.map(({ id }) => setOutIn(id)))) {
    const { x, y } = place(table)
    table.run(30, still)
    expect(place(table).x).toBeCloseTo(x, 1)
    expect(place(table).y).toBeCloseTo(y, 0)
    expect(y).toBeLessThan(table.simulation.game.sea.y)
  }
})
