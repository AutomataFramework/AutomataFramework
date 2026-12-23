import { hostOf, createSimulationHost } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  entitiesOf,
  hashState,
  newState,
  randomInteger,
  randomPick,
  relation,
  restoreState,
  serialize,
  step,
  trait,
} from '../../../src/index.ts'
import { forAll } from '../../lib/property.ts'

const item = trait('item', { born: 0, value: 0 })
const links = relation('links')

const game: Game<Record<string, never>> = {
  traits: [item, links],
  init: () => ({}),
  update(state) {
    const items = state.world.query(item)
    const chosen = randomPick(state, items)
    const action = randomInteger(state, 0, 3)
    if (chosen === undefined || action === 0) state.world.spawn(item({ born: state.tick }))
    else if (action === 1) chosen.destroy()
    else if (action === 2) chosen.set(item, { value: state.tick })
    else {
      const target = randomPick(state, items)
      if (target !== undefined && target !== chosen) chosen.add(links(target))
    }
    return state
  },
}

test('a spawn after a destroy hashes the same with or without a restore in between', () => {
  const state = newState(game, { players: 1, seed: 1 })
  const first = state.world.spawn(item({ born: 1 }))
  state.world.spawn(item({ born: 2 }))
  first.destroy()
  const saved = serialize(state)
  state.world.spawn(item({ born: 3 }))
  const straight = hashState(state)

  const restored = restoreState(saved, hostOf(state))
  if (!restored.ok) throw new Error(restored.missing)
  restored.state.world.spawn(item({ born: 3 }))
  expect(hashState(restored.state)).toBe(straight)
  expect(entitiesOf(restored.state.world).map((entity) => entity.get(item)?.born)).toEqual([2, 3])
})

test('removing the first entity keeps the remaining entities and queries in creation order', () => {
  const { world } = newState(game, { players: 1, seed: 1 })
  const first = world.spawn(item())
  const survivors = [world.spawn(item()), world.spawn(item()), world.spawn(item())]
  world.query(item)
  first.destroy()
  expect(entitiesOf(world)).toEqual(survivors)
  expect(world.entities.filter((entity) => entity.has(item))).toEqual(survivors)
  expect([...world.query(item)]).toEqual(survivors)
  expect(world.queryFirst(item)).toBe(survivors[0])
})

test('500 seeded games match straight play at every tick after a mid-game restore', () => {
  forAll((dice) => {
    const before = 1 + dice.int(39)
    using own = createSimulationHost()
    let state = newState(game, { players: 1, seed: dice.int(1_000_000) }, own)
    for (let born = -3; born < 0; born += 1) state.world.spawn(item({ born }))
    while (state.tick < before) state = step(game, state, [])
    const saved = serialize(state)
    const initialHash = hashState(state)
    const hashes: string[] = []
    while (state.tick < 40) {
      state = step(game, state, [])
      hashes.push(hashState(state))
    }

    const restored = restoreState(saved, hostOf(state))
    if (!restored.ok) throw new Error(restored.missing)
    state = restored.state
    expect(hashState(state)).toBe(initialHash)
    for (const hash of hashes) {
      state = step(game, state, [])
      expect(hashState(state), `tick ${state.tick}`).toBe(hash)
    }
  }, 500)
})
