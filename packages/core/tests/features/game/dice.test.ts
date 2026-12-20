import { expect, test } from 'bun:test'
import { type State, chance, newState, random, randomInteger, randomPick, seededRandom } from '../../../src/index.ts'

const fresh = (seed = 42): State<unknown> => newState({ init: () => ({}), update: (own) => own }, { players: 1, seed })

/** The seed one plain `random` call would leave, from the same seed. */
function afterOneDraw(seed: number): number {
  const twin = fresh(seed)
  random(twin)
  return twin.seed
}

test('randomInteger stays inside both ends over 6,000 seeded draws and reaches each end', () => {
  const state = fresh()
  const seen = new Set<number>()
  for (let index = 0; index < 6000; index += 1) {
    const rolled = randomInteger(state, -2, 3)
    expect(Number.isInteger(rolled) && rolled >= -2 && rolled <= 3).toBe(true)
    seen.add(rolled)
  }
  expect([...seen].toSorted((one, two) => one - two)).toEqual([-2, -1, 0, 1, 2, 3])
})

test('randomPick gives every member, and undefined for an empty list', () => {
  const state = fresh()
  const list = ['apple', 'pear', 'plum']
  const seen = new Set<string | undefined>()
  for (let index = 0; index < 300; index += 1) seen.add(randomPick(state, list))
  expect([...seen].toSorted()).toEqual(['apple', 'pear', 'plum'])
  expect(randomPick(state, [])).toBeUndefined()
})

test('chance of 0 never comes up and chance of 1 always does', () => {
  const state = fresh()
  for (let index = 0; index < 2000; index += 1) {
    expect(chance(state, 0)).toBe(false)
    expect(chance(state, 1)).toBe(true)
  }
})

test('each dice call draws random exactly once, whatever it is given', () => {
  const calls: [string, (state: State<unknown>) => unknown][] = [
    ['randomInteger', (state) => randomInteger(state, 1, 6)],
    ['randomInteger one face', (state) => randomInteger(state, 4, 4)],
    ['randomPick', (state) => randomPick(state, [1, 2, 3])],
    ['randomPick empty', (state) => randomPick(state, [])],
    ['chance', (state) => chance(state, 0.5)],
    ['chance never', (state) => chance(state, 0)],
  ]
  for (const [name, call] of calls)
    for (const seed of [1, 99, -5, 123456]) {
      const state = fresh(seed)
      call(state)
      expect([name, seed, state.seed]).toEqual([name, seed, afterOneDraw(seed)])
    }
})

test('seed 7 preserves the original sound stream', () => {
  expect(Array.from({ length: 8 }, seededRandom(7))).toEqual([
    0.011704753153026104, 0.06195825757458806, 0.97690763277933, 0.6990287057124078, 0.5214452685322613,
    0.4055216880515218, 0.4662326325196773, 0.23992518591694534,
  ])
})
