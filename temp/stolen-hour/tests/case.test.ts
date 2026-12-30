import { afterEach, describe, expect, test } from 'bun:test'
import { restoreState, serialize } from '@automataframework/core'
import en from '../messages/en.json' with { type: 'json' }
import es from '../messages/es.json' with { type: 'json' }
import { streetsFile } from '../make-map.ts'
import streets from '../public/content/streets.json' with { type: 'json' }
import { grace, midnight } from '../src/evening.ts'
import { stolenHour } from '../src/game.ts'
import { type Table, goHome, openTown } from './play.ts'

afterEach(goHome)

const gaps = (words: string) => (words.match(/\{\w+\}/g) ?? []).toSorted()

const intro = (town: Table) => {
  town.until('the mayor to arrive', () => !!town.line).hear('arrivalSix')
  return town.until('the case to open', () => !town.case.sequences.runs.length)
}
const toolsBought = (town: Table) => {
  town.look([15, 19], 'fountain', 'takeCoins')
  town.look([37, 19], 'crates')
  town.look([42, 20], 'barrel')
  town.meet('pell', 'askCart')
  for (const item of ['hook', 'bottle']) town.ask('shop.sell', { shop: 'cart', item })
  for (const item of ['lens', 'lantern']) town.ask('shop.buy', { shop: 'cart', item })
  return town
}
const chimeFound = (town: Table) => {
  town.meet('bram', 'askSix')
  town.look([57, 10], 'boathouse')
  town.ask('items.use', { id: 'lantern' })
  town.look([57, 10], 'boathouse-lit')
  return town
}

/** Saves a game, opens it in a second town, and plays both on in the same way. */
async function bothWays(town: Table, play: (town: Table) => unknown) {
  const other = await openTown(99)
  const saved = structuredClone(serialize(town.simulation)) as Parameters<typeof restoreState>[0]
  const restored = restoreState(saved as never, other.simulation as never) as { ok: boolean }
  expect(restored.ok).toBe(true)
  other.state = other.simulation.state as never
  expect(other.hash).toBe(town.hash)
  play(town)
  play(other)
  expect(other.case).toEqual(town.case)
  expect(other.hash).toBe(town.hash)
  return other
}

describe('the case', () => {
  test('can be solved from the first line to the last', async () => {
    const town = chimeFound(toolsBought(intro(await openTown())))
    expect(town.case.coins).toBe(3)
    town.meet('odette', 'askSaw')
    town.ask('items.use', { id: 'lens' })
    town.look('tower', 'tower-lens')
    town.meet('ivo', 'askAngry')
    expect(town.case.clues).toBe(6)
    town.meet('mayor', 'nameMarla', 'proofOil')
    town.until('the confession', () => town.line?.card === 'confession').hear('letHerRing')
    town.run(2000)
    expect(town.state.outcome).toBe('win')
    expect(town.case.time).toBeLessThan(midnight / 2)
  })

  test('needs more than a feeling to name Marla, and is lost with the wrong name', async () => {
    const town = chimeFound(toolsBought(intro(await openTown())))
    town.meet('mayor', 'nameMarla', 'proofFeeling')
    expect(() => town.meet('mayor', 'nameMarla', 'proofOil')).toThrow('Cannot answer')
    town.hear('proofFeeling').meet('mayor', 'nameBram')
    town.run(10)
    expect(town.state.outcome).toBe('lose')
  })

  test('is lost at midnight, and the next try starts with time to spare', async () => {
    const town = intro(await openTown())
    town.case.time = midnight - 2
    town.run(200)
    expect(town.state.outcome).toBe('lose')
    const checkpoint = { ...structuredClone(town.case), time: midnight - 60 }
    expect((stolenHour.retry?.(checkpoint, town.case) as typeof checkpoint | undefined)?.time).toBe(midnight - grace)
  })

  test('has seven lamps, and Marla lights them all', async () => {
    const town = intro(await openTown())
    town.run(midnight - 100)
    expect(town.case.lamps.toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7].map((lamp) => `lamp-${lamp}`))
  })
})

describe('a save', () => {
  test('taken in the middle of a cutscene plays on', async () => {
    const town = (await openTown()).run(150)
    expect(town.case.sequences.runs).toHaveLength(1)
    await bothWays(town, intro)
  })
  test('taken at an open choice keeps the choice', async () => {
    const town = intro(await openTown())
    town.walk('bakery').press('use')
    const other = await bothWays(town, (one) => one.run(30))
    expect(other.line?.choices?.map(({ words }) => words)).toEqual(['askSaw', 'askBun', 'goodEvening'])
    other.hear('askSaw')
    expect(other.case.clues).toBe(1)
  })
  test('taken on the very line that gives a clue does not give it twice, or lose it', async () => {
    const town = intro(await openTown())
    town.walk('bakery').press('use').ask('talk.choose', { index: 0 })
    expect(town.line?.card).toBe('odette-saw')
    const other = await bothWays(town, (one) => one.hear())
    expect(other.case.clues).toBe(1)
    expect(other.case.rules.qualities['goal.witness.done']).toBe(town.case.rules.qualities['goal.witness.done'])
  })
  test('taken inside the last cutscene still ends the case', async () => {
    const town = chimeFound(toolsBought(intro(await openTown())))
    town.ask('items.use', { id: 'lens' }).look('tower', 'tower-lens')
    town.meet('mayor', 'nameMarla', 'proofOil').until('the confession', () => town.line?.card === 'confession')
    town.ask('talk.next').ask('talk.next')
    const other = await bothWays(town, (one) => one.hear('mayorDecides').run(2000))
    expect(other.state.outcome).toBe('win')
  })
  test('taken while everybody is walking keeps every step', async () => {
    const town = intro(await openTown()).run(777)
    await bothWays(town, (one) => one.run(3000))
  })
})

test('the streets on file are the streets in the plan', () => {
  expect(streets.grid).toEqual(JSON.parse(JSON.stringify(streetsFile.grid)))
  expect(streets.places).toEqual(JSON.parse(JSON.stringify(streetsFile.places)))
})

test('both languages have the same words with the same gaps', () => {
  expect(Object.keys(es)).toEqual(Object.keys(en))
  for (const [key, words] of Object.entries(en)) expect(gaps(es[key as keyof typeof es])).toEqual(gaps(words))
})
