import { afterEach, describe, expect, test } from 'bun:test'
import { position2D } from '@automataframework/core'
import { placeKeeper } from '../src/keeper.ts'
import { crab, gate, highSea, jelly, keeper, keeperOf, levelOf, lowSea, raft, urchin } from '../src/things.ts'
import { deck, ringRest } from '../src/tide.ts'
import { type Table, goHome, press, setOutIn } from './play.ts'

const still = press(0)
const settle = 150
afterEach(goHome)

function ring(table: Table, wait = settle) {
  table.run(1, still)
  table.run(1, press(0, 0, ['ring']))
  table.run(wait, still)
}
const own = (table: Table) => keeperOf(table.simulation)!.get(keeper)!
const place = (table: Table) => ({ ...keeperOf(table.simulation)!.get(position2D)! })
const put = (table: Table, x: number, y: number) => placeKeeper(table.simulation, keeperOf(table.simulation)!, { x, y })

describe('the bell', () => {
  test('raises the whole sea to its mark, and lowers it again', async () => {
    const table = await setOutIn('harbour')
    const { sea } = table.simulation.game
    const level = levelOf('harbour')
    expect(sea.y).toBe(lowSea(level))
    ring(table)
    expect(sea.y).toBe(highSea(level))
    ring(table)
    expect(sea.y).toBe(lowSea(level))
  })

  test('turns the sea round while it is still moving, but not at once', async () => {
    const table = await setOutIn('harbour')
    const { sea } = table.simulation.game
    ring(table, 4)
    ring(table, ringRest)
    expect(sea.high).toBe(true)
    expect(table.simulation.game.rings).toBe(1)
    ring(table, 1)
    expect(sea.high).toBe(false)
  })
})

describe('what the tide does', () => {
  test('lifts a swimmer to the surface, and sets the keeper down when it goes', async () => {
    const table = await setOutIn('harbour')
    table.run(130, press(1))
    const bottom = place(table).y
    ring(table)
    expect(own(table).swimming).toBe(true)
    expect(place(table).y).toBeLessThan(bottom - 60)
    ring(table)
    expect(own(table).swimming).toBe(false)
    expect(place(table).y).toBeCloseTo(bottom, 0)
  })

  test('carries the rafts, and works the gates', async () => {
    const table = await setOutIn('storm')
    const { simulation } = table
    const fits = () =>
      [...simulation.query(gate)].map((entity) => entity.get(gate)!).map(({ high, open }) => high === open)
    const [float] = simulation.query(raft, position2D)
    expect(fits().every((matches) => !matches)).toBe(true)
    ring(table)
    expect(fits().every(Boolean)).toBe(true)
    expect(float!.get(position2D)!.y).toBe(simulation.game.sea.y - deck)
  })

  test('tucks the crabs away', async () => {
    const table = await setOutIn('crabs')
    const [walker] = table.simulation.query(crab, position2D)
    const { game } = table.simulation
    ring(table)
    expect(walker!.get(crab)!.tucked).toBe(true)
    put(table, walker!.get(position2D)!.x, walker!.get(position2D)!.y - 4)
    table.run(5, still)
    expect(game.life.health.now).toBe(game.life.health.most)
    put(table, 40, 180)
    ring(table)
    put(table, walker!.get(position2D)!.x, walker!.get(position2D)!.y - 4)
    table.run(5, still)
    expect(game.life.health.now).toBe(game.life.health.most - 1)
  })

  test('strands the jellies: they sting in the water and throw the keeper from the floor', async () => {
    const table = await setOutIn('harbour')
    const { game } = table.simulation
    const [drum] = table.simulation.query(jelly, position2D)
    expect(drum!.get(jelly)!.dry).toBe(true)
    const { x, y } = drum!.get(position2D)!
    put(table, x, y - 40)
    let top = y
    table.run(90, () => {
      top = Math.min(top, place(table).y)
      return still
    })
    expect(top).toBeLessThan(y - 70)
    ring(table)
    game.life.health.now = game.life.health.most
    put(table, x, drum!.get(position2D)!.y)
    table.run(20, still)
    expect(game.life.health.now).toBe(game.life.health.most - 1)
  })
})

test('an urchin takes one heart and gives time to get away', async () => {
  const table = await setOutIn('reef')
  const [spines] = table.simulation.query(urchin, position2D)
  const { x, y } = spines!.get(position2D)!
  const { health } = table.simulation.game.life
  put(table, x, y - 4)
  table.run(30, still)
  expect(health.now).toBe(health.most - 1)
})
