import { createSimulationHost } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { beforeEach, expect, test } from 'bun:test'
import {
  type Game,
  type RuleMemory,
  createRuleManager,
  createRuleMemory,
  hashState,
  recordPlay,
  replayPlay,
  setFlag,
  takeFeedback,
} from '@automataframework/core'
import {
  buy,
  craft,
  registerRecipeActions,
  registerShopActions,
  sell,
  stockLeft,
  tradeProblems,
} from '../../../src/entries/trade.ts'
import { giveItem } from '../../../src/entries/items.ts'
import { pack, shop, recipes } from '../../lib/inventory.ts'

beforeEach(() => {
  takeFeedback(testSimulation())
})
test('B16: purchases require access, money, stock and room for the whole order', () => {
  const memory = createRuleMemory()
  function refused(item: string, count: number, reason: ReturnType<typeof buy>) {
    const before = structuredClone(memory)
    expect(buy(shop, pack, memory, item, count)).toBe(reason)
    expect(memory).toEqual(before)
  }
  refused('axe', 1, 'closed')
  setFlag(memory, 'near', true)
  refused('axe', 1, 'no-money')
  giveItem(pack, memory, 'coin', 30)
  refused('axe', 2, 'no-stock')
  refused('apple', 0, 'unknown')
  refused('ore', 1, 'unknown')
  giveItem(pack, memory, 'apple', 8)
  refused('apple', 2, 'no-room')
  expect(buy(shop, pack, memory, 'axe')).toBe('bought')
  expect(memory.items).toEqual({ coin: 18, apple: 8, axe: 1 })
  expect(stockLeft(shop, memory, 'axe')).toBe(0)
  expect(stockLeft(shop, memory, 'apple')).toBeNull()
  refused('axe', 1, 'no-stock')
})

test('a sale pays for every item or leaves both counts untouched', () => {
  const memory = createRuleMemory()
  giveItem(pack, memory, 'ore', 3)
  expect(sell(shop, pack, memory, 'ore')).toBe('closed')
  setFlag(memory, 'near', true)
  expect(sell(shop, pack, memory, 'ore', 4)).toBe('none-held')
  expect(sell(shop, pack, memory, 'ore', 2)).toBe('sold')
  expect(memory.items).toEqual({ ore: 1, coin: 6 })
  giveItem(pack, memory, 'coin', 92)
  expect(sell(shop, pack, memory, 'ore')).toBe('closed')
  expect(memory.items).toEqual({ ore: 1, coin: 98 })
})

test('B17: crafting checks every ingredient and output space before taking anything', () => {
  const memory = createRuleMemory()
  giveItem(pack, memory, 'ore', 4)
  expect(craft(recipes, pack, memory, 'make')).toBe('missing')
  expect(memory.items).toEqual({ ore: 4 })
  giveItem(pack, memory, 'stick', 2)
  expect(craft({ ...recipes, when: shop.when }, pack, memory, 'make')).toBe('closed')
  expect(craft(recipes, pack, memory, 'make')).toBe('crafted')
  expect(craft(recipes, pack, memory, 'make')).toBe('no-room')
  expect(memory.items).toEqual({ ore: 2, stick: 1, pick: 1 })
})

test('B18: a screen request keeps the hash and replay passes no screen on', () => {
  using recordingHost = createSimulationHost()

  const manager = createRuleManager()
  registerShopActions(manager, [shop], pack)
  registerRecipeActions(manager, [recipes], pack)
  for (const [trigger, id] of [
    ['shop', 'smith'],
    ['recipes', 'forge'],
  ] as const) {
    manager.registerTrigger(trigger)
    manager.addRule({
      id,
      trigger,
      repeat: 'always',
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name: trigger + '.open', params: { id } }],
    })
  }
  const game: Game<RuleMemory> = {
    init() {
      const memory = createRuleMemory()
      setFlag(memory, 'near', true)
      return memory
    },
    update(state, _inputs, simulation) {
      const hash = hashState(state)
      manager.fire(simulation, state.game, 'shop', { tick: state.tick, player: 0 })
      expect(hashState(state)).toBe(hash)
      return state
    },
  }
  const recording = recordPlay(game, { players: 1, seed: 17 }, undefined, recordingHost)
  recording.push([{ down: [], sticks: {} }])
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([
    { type: 'screen', open: 'shop', id: 'smith', player: 0 },
  ])
  expect(replayPlay(game, recording.finish(), recordingHost).same).toBe(true)
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([])
  const memory = createRuleMemory()
  manager.fire(testSimulation(recordingHost), memory, 'shop', { tick: 1 })
  manager.fire(testSimulation(recordingHost), memory, 'recipes', { tick: 1 })
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([{ type: 'screen', open: 'crafting', id: 'forge' }])
})

test('commands check the sending player and subject on every transaction', () => {
  const simulation = testSimulation()
  const manager = createRuleManager<string>()
  manager.registerCondition('at', (event) => event.subject === 'smith' && event.player === 1)
  const when = [{ id: 'near', type: 'custom', name: 'at' }] as const
  registerShopActions(manager, [{ ...shop, when: [...when] }], pack)
  registerRecipeActions(manager, [{ ...recipes, when: [...when] }], pack)
  const memory = createRuleMemory()
  giveItem(pack, memory, 'ore', 6)
  giveItem(pack, memory, 'stick', 1)
  const trade = (player: number, subject: string) => {
    const options = { tick: 0, player, subject }
    manager.command(
      simulation,
      memory,
      { name: 'shop.sell', params: { shop: 'smith', item: 'ore', count: 4 } },
      options,
    )
    manager.command(simulation, memory, { name: 'shop.buy', params: { shop: 'smith', item: 'axe' } }, options)
    manager.command(
      simulation,
      memory,
      { name: 'recipes.craft', params: { recipes: 'forge', recipe: 'make' } },
      options,
    )
  }
  trade(0, 'smith')
  trade(1, 'away')
  expect(memory.items).toEqual({ ore: 6, stick: 1 })
  trade(1, 'smith')
  expect(memory.items).toEqual({ ore: 0, stick: 0, coin: 0, axe: 1, pick: 1 })
})

test('trade registration rejects invalid prices, missing items and repeated ingredients', () => {
  const manager = createRuleManager()
  expect(() => registerShopActions(manager, [{ ...shop, money: 'cash' }], pack)).toThrow('cash')
  expect(() => registerShopActions(manager, [{ ...shop, buys: [{ id: 'ore', item: 'ore', price: 0 }] }], pack)).toThrow(
    'price',
  )
  expect(tradeProblems({ ...shop, items: 'missing' }, pack)[0]?.path).toEqual(['items'])
  const row = recipes.recipes[0]!
  const again = row.from.map((part) => ({ ...part, id: part.id + '-again' }))
  expect(() =>
    registerRecipeActions(manager, [{ ...recipes, recipes: [{ ...row, from: [...row.from, ...again] }] }], pack),
  ).toThrow('ore')
})
