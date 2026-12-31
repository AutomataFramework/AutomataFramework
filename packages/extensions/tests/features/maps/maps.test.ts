import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test, spyOn } from 'bun:test'
import {
  type Game,
  type PlayerInput,
  commandRunner,
  createRollbackSession,
  contentValue,
  createRuleManager,
  takeFeedback,
  createRuleMemory,
  recordPlay,
  replayPlay,
  setFlag,
} from '@automataframework/core'
import {
  canTravel,
  clearWaypoint,
  mapWaypoint,
  setWaypoint,
  findPlace,
  mapPins,
  mapKind,
  mapsProblems,
  pinMap,
  placeFound,
  registerMapActions,
  unpinMap,
  updateMap,
} from '../../../src/entries/maps.ts'
import { createLevels, requestLevel, updateLevels } from '../../../src/entries/levels.ts'
import { createLife, kill } from '../../../src/entries/life.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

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

test('B21: discovery includes the reach boundary and survives a save and load', () => {
  const memory = createRuleMemory()
  expect(placeFound(file, memory, 'home')).toBe(true)
  updateMap(testSimulation(), file, memory, { x: 16, y: 10 })
  expect(placeFound(file, memory, 'gate')).toBe(false)
  updateMap(testSimulation(), file, memory, { x: 13, y: 14 })
  expect(placeFound(file, memory, 'gate')).toBe(true)
  checkReplay(
    {
      init: createRuleMemory,
      update(state, _inputs, simulation) {
        if (state.tick === 1) {
          updateMap(simulation, file, state.game, { x: 14, y: 10 })
          pinMap(file, state.game, position2D)
        }
        return state
      },
    },
    2,
    6,
    (loaded) => {
      expect(placeFound(file, loaded, 'gate')).toBe(true)
      expect(mapPins(file, loaded)).toEqual([{ slot: 0, position2D }])
    },
  )
})

test('B22: eight rounded pins fill a map and removing one frees its slot', () => {
  const memory = createRuleMemory()
  for (let slot = 0; slot < 8; slot++) expect(pinMap(file, memory, position2D)).toBe(slot)
  expect(pinMap(file, memory, position2D)).toBeNull()
  expect(unpinMap(file, memory, 3)).toBe(true)
  expect(unpinMap(file, memory, 3)).toBe(false)
  expect(pinMap(file, memory, { x: 1.7, y: 3.1 })).toBe(3)
  expect(mapPins(file, memory)[3]).toEqual({ slot: 3, position2D: { x: 2, y: 3 } })
  expect(mapPins({ ...file, id: 'island' }, memory)).toEqual([])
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

test('only a rule can reveal a place while a player may add and remove pins', () => {
  const simulation = testSimulation()
  const rules = createRuleManager()
  registerMapActions(rules, [file], init)
  rules.registerTrigger('visit')
  const find = { name: 'map.find', params: travel.params }
  rules.addRule({
    id: 'visit',
    trigger: 'visit',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'custom', ...find }],
  })
  const memory = createRuleMemory()
  const options = { tick: 1, player: 0 }
  const warning = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect(rules.command(simulation, memory, find, options)).toBe(false)
  } finally {
    warning.mockRestore()
  }
  expect(placeFound(file, memory, 'gate')).toBe(false)
  rules.fire(simulation, memory, 'visit', options)
  expect(placeFound(file, memory, 'gate')).toBe(true)
  rules.command(simulation, memory, { name: 'map.pin', params: { map: 'town', x: 1, y: 2 } }, options)
  expect(mapPins(file, memory)).toHaveLength(1)
  rules.command(simulation, memory, { name: 'map.unpin', params: { map: 'town', slot: 0 } }, options)
  expect(mapPins(file, memory)).toEqual([])
})

test('a waypoint replaces only its own map destination and rejects invalid coordinates without writing', () => {
  const memory = createRuleMemory()
  expect(mapWaypoint(file, memory)).toBeNull()
  expect(clearWaypoint(file, memory)).toBe(false)
  expect(setWaypoint(file, memory, { x: NaN, y: 1 })).toBe(false)
  expect(memory).toEqual(createRuleMemory())
  expect(setWaypoint(file, memory, position2D)).toBe(true)
  expect(setWaypoint(file, memory, { x: -0.4, y: 3.8 })).toBe(true)
  expect(setWaypoint(file, memory, { x: 12, y: Infinity })).toBe(false)
  expect(setWaypoint(file, memory, { x: 2 ** 53, y: 0 })).toBe(false)
  expect(mapWaypoint(file, memory)).toEqual({ x: 0, y: 4 })
  expect(mapWaypoint({ ...file, id: 'island' }, memory)).toBeNull()
  expect(mapPins(file, memory)).toEqual([])
  expect(clearWaypoint(file, memory)).toBe(true)
  expect(mapWaypoint(file, memory)).toBeNull()
})

test('a saved waypoint survives loading and replays the same player commands', () => {
  const set = { name: 'map.waypoint', params: { map: file.id, ...position2D } }
  const clear = { name: 'map.unwaypoint', params: { map: file.id } }
  const after = checkReplay(
    {
      init,
      update(state, _inputs, simulation) {
        if (state.tick === 0 || state.tick === 2)
          expect(
            manager.command(simulation, state.game.memory, state.tick ? clear : set, {
              tick: state.tick,
              player: 0,
              subject: state.game,
            }),
          ).toBe(true)
        return state
      },
    },
    2,
    4,
    ({ memory }) => expect(mapWaypoint(file, memory)).toEqual(position2D),
  )
  expect(mapWaypoint(file, after.memory)).toBeNull()
  const recording = recordPlay(game, { seed: 42, players: 1 })
  recording.push([{ ...idle, commands: [set] }])
  const replay = replayPlay(game, recording.finish())
  expect(replay.same).toBe(true)
  expect(mapWaypoint(file, replay.state.game.memory)).toEqual(position2D)
})

test('B23: travel requires discovery, open conditions, life and an idle level queue', () => {
  const simulation = testSimulation()
  const subject = init()
  const { memory, levels, life } = subject
  const options = { tick: 0, player: 0, subject }
  const ask = () => manager.command(simulation, memory, travel, options)
  setFlag(memory, 'open', true)
  ask()
  expect(levels.queue).toEqual([])
  findPlace(simulation, file, memory, 'gate')
  setFlag(memory, 'open', false)
  ask()
  expect(levels.queue).toEqual([])
  setFlag(memory, 'open', true)
  expect(canTravel(file, memory, 'home', manager, options)).toBe(false)
  ask()
  expect(levels.queue).toEqual([{ to: 'hall', arrive: 'west', reason: 'rule' }])
  updateLevels(simulation, options, levels)
  updateLevels(simulation, { tick: 42 }, levels)
  requestLevel(levels, { to: 'another', reason: 'game' })
  updateLevels(simulation, { tick: 43 }, levels)
  ask()
  expect(levels.queue).toEqual([])
  updateLevels(simulation, { tick: 85 }, levels)
  kill(simulation, { tick: 86 }, life)
  ask()
  expect(levels.queue).toEqual([])
})

test('B23: a recorded trip changes levels and a late command reaches the same confirmed hash', () => {
  const start = { seed: 42, players: 2 }
  const recording = recordPlay(game, start)
  recording.push([idle, press])
  for (let tick = 1; tick < 48; tick++) recording.push([idle, idle])
  const replay = replayPlay(game, recording.finish())
  expect(replay.same).toBe(true)
  expect(replay.state.game.levels.now).toBe('hall')
  expect(mapPins(file, replay.state.game.memory)).toHaveLength(1)
  const late = createRollbackSession(game, start, { place: 0 })
  const timely = createRollbackSession(game, start, { place: 0 })
  const message = { type: 'inputs' as const, place: 1, from: 2, at: 0, list: [press, idle, idle, idle] }
  timely.receive(message)
  for (let tick = 0; tick < 6; tick++) {
    late.advance(() => idle)
    timely.advance(() => idle)
  }
  late.receive(message)
  late.advance()
  expect(late.rollbacks).toBe(1)
  expect(late.confirmed).toBe(6)
  expect(late.play().end).toEqual(timely.play().end)
  expect(late.state.game.levels.change?.to).toBe('hall')
  late.context.destroy()
  timely.context.destroy()
})

test('B24: map registration rejects missing graph places and doors', () => {
  const references = {
    paths: [
      {
        id: 'roads',
        format: 1 as const,
        kind: 'paths' as const,
        graph: { places: [{ id: 'home', position2D }], edges: [] },
      },
    ],
    places: [{ kind: 'places' as const, id: 'hall', format: 1 as const, doors: [], checkpoints: [], signs: [] }],
  }
  expect(mapsProblems(file, references).map((problem) => problem.path)).toEqual([
    ['places', 0, 'id'],
    ['places', 0, 'travel', 'arrive'],
  ])
  expect(() => registerMapActions(createRuleManager(), [file], init, references)).toThrow('graph.places')
})

test('pins round small negative coordinates to positive zero and reject non-finite coordinates', () => {
  const memory = createRuleMemory()
  expect(pinMap(file, memory, { x: Number.NaN, y: 0 })).toBeNull()
  expect(pinMap(file, memory, { x: -0.1, y: -0.5 })).toBe(0)
  const pin = mapPins(file, memory)[0]!
  expect(Object.is(pin.position2D.x, 0)).toBe(true)
  expect(Object.is(pin.position2D.y, 0)).toBe(true)
})

test('two travel commands in one tick queue only the first destination', () => {
  const simulation = testSimulation()
  const rules = createRuleManager<Trip>()
  const other = { ...entry, id: 'tower', found: true, travel: { to: 'tower', arrive: 'north' } }
  registerMapActions(
    rules,
    [contentValue(mapKind, { ...file, places: [...file.places, other] })],
    (event) => event.subject!,
  )
  const subject = init()
  findPlace(simulation, file, subject.memory, 'gate')
  setFlag(subject.memory, 'open', true)
  const options = { tick: 0, player: 0, subject }
  rules.command(simulation, subject.memory, travel, options)
  rules.command(simulation, subject.memory, { name: 'map.travel', params: { map: 'town', place: 'tower' } }, options)
  expect(subject.levels.queue).toEqual([{ to: 'hall', arrive: 'west', reason: 'rule' }])
})

test('HUD: maps sends one event for a real change', () => {
  const simulation = testSimulation()
  takeFeedback(simulation)
  const memory = createRuleMemory()
  findPlace(simulation, file, memory, 'home')
  findPlace(simulation, file, memory, 'gate')
  findPlace(simulation, file, memory, 'gate')
  expect(takeFeedback(simulation)).toEqual([{ type: 'hud', name: 'discover' }])
})
