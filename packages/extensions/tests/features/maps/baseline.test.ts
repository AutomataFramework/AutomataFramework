import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type PlayerInput,
  commandRunner,
  contentValue,
  createRuleManager,
  createRuleMemory,
  replayPlay,
  setFlag,
} from '@automataframework/core'
import { createLevels, updateLevels } from '../../../src/entries/levels.ts'
import { createLife } from '../../../src/entries/life.ts'
import { findPlace, mapKind, registerMapActions } from '../../../src/entries/maps.ts'
import { giveItem } from '../../../src/entries/items.ts'
import { pack } from '../../lib/inventory.ts'
const position2D = { x: 10, y: 10 }
const entry = {
  id: 'gate',
  name: 'east',
  legend: 'door',
  reach: 5,
  position2D,
  travel: { to: 'hall', arrive: 'west', when: [{ type: 'flag', name: 'open', value: true }] },
}
const file = contentValue(mapKind, {
  format: 1,
  id: 'town',
  kind: 'map',
  paths: 'roads',
  legend: [{ id: 'door', label: 'gates', icon: 'door' }],
  places: [entry, { id: 'home', name: 'home', position2D, legend: 'door', found: true }],
})
function init() {
  const memory = createRuleMemory()
  return { memory, levels: createLevels('yard'), life: createLife(2, { level: 'yard', position2D }) }
}
type Trip = ReturnType<typeof init>
const manager = createRuleManager<Trip>()
registerMapActions(manager, [file], (event) => event.subject!)
const travel = { name: 'map.travel', params: { map: 'town', place: 'gate' } }
const idle: PlayerInput = { down: [], sticks: {} }
const press = { ...idle, commands: [travel, { name: 'map.pin', params: { map: 'town', x: 2, y: 3 } }] }
const game: Game<Trip> = {
  init() {
    const data = init()
    giveItem(pack, data.memory, 'coin')
    findPlace(testSimulation(), file, data.memory, 'gate')
    setFlag(data.memory, 'open', true)
    return data
  },
  command: commandRunner(manager, (state) => ({ subject: state.game, memory: state.game.memory })),
  update(state, _inputs, simulation) {
    updateLevels(simulation, state, state.game.levels)
    return state
  },
}
test('E11: the trip recorded on 466e9a72 replays unchanged', () => {
  expect(
    replayPlay(game, {
      format: 1,
      id: 'play-42',
      game: '',
      build: '',
      seed: 42,
      players: 2,
      runs: [
        [1, [idle, press]],
        [47, [idle, idle]],
      ],
      end: { tick: 48, hash: '396493d0bbca6db9' },
    }).same,
  ).toBe(true)
})
