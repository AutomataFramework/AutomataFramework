import { expect, test } from 'bun:test'
import {
  type Game,
  type PlayerInput,
  type RuleMemory,
  commandRunner,
  createRollbackSession,
  createRuleManager,
  createRuleMemory,
  createSaves,
  hashState,
  qualityOf,
  recordPlay,
  release,
  replayPlay,
  setFlag,
  step,
  type State,
} from '@automataframework/core'
import { equippedIn, giveItem, registerItemActions } from '../../../src/entries/items.ts'
import { registerRecipeActions, registerShopActions, stockLeft } from '../../../src/entries/trade.ts'
import { registerSkillActions, skillStatus } from '../../../src/entries/skills.ts'
import { pack, recipes, shop, skills } from '../../lib/inventory.ts'

const manager = createRuleManager()
registerItemActions(manager, pack)
registerSkillActions(manager, skills)
registerShopActions(manager, [shop], pack)
registerRecipeActions(manager, [recipes], pack)
const game: Game<RuleMemory> = {
  init() {
    const memory = createRuleMemory()
    setFlag(memory, 'near', true)
    for (const [id, count] of Object.entries({ coin: 12, point: 3, ore: 2, stick: 1 }))
      giveItem(pack, memory, id, count)
    return memory
  },
  command: commandRunner(manager, (state) => ({ memory: state.game })),
  update: (state) => state,
}
const start = { players: 2, seed: 13 }
const idle: PlayerInput = { down: [], sticks: {} }
const first: PlayerInput = {
  ...idle,
  commands: [
    { name: 'shop.buy', params: { shop: 'smith', item: 'axe' } },
    { name: 'equipment.equip', params: { id: 'axe' } },
    { name: 'skills.unlock', params: { id: 'arm' } },
  ],
}
const second: PlayerInput = {
  ...idle,
  commands: [
    { name: 'recipes.craft', params: { recipes: 'forge', recipe: 'make' } },
    { name: 'equipment.unequip', params: { slot: 'hand' } },
    { name: 'items.use', params: { id: 'pick' } },
    { name: 'skills.unlock', params: { id: 'reach' } },
  ],
}

test('B13: a mid-play save restores gear, skill costs and sold stock and ends at the replay hash', () => {
  const storage = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => storage.get(key) ?? null,
      set: (key, value) => storage.set(key, value),
      remove: (key) => storage.delete(key),
    },
    'town',
    () => 1,
  )
  const recording = recordPlay(game, start)
  const state = recording.push([idle, first])
  const hash = hashState(state)
  expect(saves.write('1', state).ok).toBe(true)
  recording.push([idle, second])
  const play = recording.finish()
  expect(replayPlay(game, play).same).toBe(true)
  const loaded = saves.read('1')
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  const restored = loaded.value as State<RuleMemory>
  expect(hashState(restored)).toBe(hash)
  const memory = restored.game
  expect(memory.items).toEqual({ coin: 0, point: 2, ore: 2, stick: 1, axe: 1 })
  expect(equippedIn(pack, memory, 'hand')?.id).toBe('axe')
  expect(qualityOf(memory, 'stat.attack')).toBe(2)
  expect(stockLeft(shop, memory, 'axe')).toBe(0)
  expect(skillStatus(skills, memory, 'reach')).toBe('open')
  const end = step(game, restored, [idle, second])
  expect(hashState(end)).toBe(play.end.hash)
  expect(equippedIn(pack, end.game, 'hand')?.id).toBe('pick')
  expect(skillStatus(skills, end.game, 'reach')).toBe('unlocked')
})

test('late trade, equipment and skill commands converge to the on-time confirmed hash', () => {
  const late = createRollbackSession(game, start, { place: 0 })
  const onTime = createRollbackSession(game, start, { place: 1 })
  const list = [first, second, idle, idle]
  try {
    for (let tick = 0; tick < 6; tick++) {
      onTime.receive({ type: 'inputs', place: 0, from: tick + 2, list: [idle], at: tick })
      onTime.advance(() => list[tick] ?? idle)
      late.advance(() => idle)
    }
    late.receive({ type: 'inputs', place: 1, from: 2, list, at: 3 })
    late.advance()
    expect(late.rollbacks).toBe(1)
    expect(onTime.rollbacks).toBe(0)
    expect(late.confirmed).toBe(6)
    expect(late.play().end).toEqual(onTime.play().end)
    expect(late.state.game.items).toEqual({ coin: 0, point: 0, ore: 0, stick: 0, axe: 1, pick: 1 })
    expect(replayPlay(game, late.play()).same).toBe(true)
  } finally {
    release(late.context)
    release(onTime.context)
  }
})
