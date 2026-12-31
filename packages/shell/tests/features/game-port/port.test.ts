import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { storyPort } from '../../../src/game-port/story.ts'
import type { State } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import {
  type Simulation,
  type Game,
  type RuleMemory,
  createRuleMemory,
  addItem,
  createSimulationHost,
  createFeed,
  newState,
  step,
  createRollbackSession,
  notice,
} from '@automataframework/core'
import { createPauseHolders, followSound, pauseHolderNames, type PauseHolder } from '../../../src/events/holders.ts'
import { debugGate } from '../../../src/debug/wire.ts'
import { createGameScreens } from '../../../src/selection/screens.ts'
import { commandFeed } from '../../../src/play-input/commands.ts'
import { wireGame } from '../../../src/game-port/game.ts'
import { createEvents } from '../../../src/events/bus.ts'
import type { View } from '../../../src/host/host.ts'
import { checkedReader, loadFiles } from '../../../src/files/page.ts'
import { createSettings } from '../../../src/settings/settings.ts'
import { connectSound } from '../../../src/sound/sound.ts'
import { createParts } from '../../../src/parts/parts.ts'
import { emit } from '../../../src/room/session.ts'
import { handClock } from '../../lib/hand-clock.ts'

const read = () => [{ down: ['jump'], sticks: {} }]
const idle = { down: [], sticks: {} }
const select = {
  format: 1,
  kind: 'select',
  id: 'pack',
  tabs: [{ type: 'inventory', id: 'bag', items: 'items' }],
} as const
test('B8 and B61: only a lone debug hold permits one step after the first press', () => {
  const holders = createPauseHolders()
  const names: readonly PauseHolder[] = ['menu', 'select', 'screen', 'wheel', 'debug', 'turn']
  expect(names).toEqual(pauseHolderNames)
  let waiting = true
  const gate = debugGate(
    holders,
    () => waiting,
    () => false,
  )
  const playing = () => gate.playing(() => holders.free('debug'))
  expect(playing()).toBe(false)
  gate.freeze(true)
  gate.stepOnce()
  expect(playing()).toBe(false)
  waiting = false
  expect(playing()).toBe(false)
  gate.stepOnce()
  expect(playing()).toBe(true)
  expect(playing()).toBe(false)
  holders.set('select', true)
  holders.set('select', true)
  expect(holders.held.get()).toEqual(['select', 'debug'])
  gate.stepOnce()
  expect(playing()).toBe(false)
  gate.freeze(false)
  expect(playing()).toBe(false)
  holders.set('select', false)
  expect(playing()).toBe(true)
})

test('B64: music follows both the view and the last holder', () => {
  const holders = createPauseHolders()
  const view = atom({ kind: 'play' })
  const heard: boolean[] = []
  followSound(view, holders, { playing: (on) => heard.push(on) })
  holders.set('debug', true)
  holders.set('screen', true)
  holders.set('debug', false)
  holders.set('screen', false)
  view.set({ kind: 'screen' })
  expect(heard).toEqual([true, false, false, false, true, false])
})

test('B63: a held local purchase changes the selected memory and marks play unsaved before any tick', () => {
  const own = createSimulationHost()
  const game: Game<{ memories: RuleMemory[] }> = {
    init: () => ({ memories: [createRuleMemory(), createRuleMemory()] }),
    command: (state, command, player) => addItem(state.game.memories[player]!, command.name),
    update: (state) => state,
  }
  const state = newState(game, { players: 2, seed: 1 }, own)
  const view = atom<View>({ kind: 'play' })
  const holders = createPauseHolders()
  const screens = createGameScreens({
    holders,
    allowed: () => view.get().kind === 'play' && !state.outcome,
    tabs: () => 3,
  })
  const feed = commandFeed(createFeed(), { own, holders })
  const events = createEvents()
  const playSaved = atom(true)
  const port = wireGame({
    own,
    game,
    view,
    feed,
    events,
    screens,
    page: { ruleMemory: 'game.memories.{player}' },
    session: { state: () => state, reader: undefined, online: undefined, playSaved },
    select: () => ({ ...select, tabs: [...select.tabs] }),
  })
  const signals: string[] = []
  events.on('feedback', (lines) => {
    for (const line of lines) if (line.type === 'hud') signals.push(line.name)
  })
  const peek = () => [{ ...idle, down: ['peek'] }]
  feed.next(peek)
  feed.next(peek)
  expect(signals).toEqual(['hud.peek'])
  const toggle = () => [idle, { down: ['select'], sticks: {} }]
  expect(feed.next(toggle)).toEqual([idle, idle])
  expect(port.open.get()?.player).toBe(1)
  port.tab(-1)
  expect(screens.selected.get()).toBe(2)
  screens.card()
  expect(port.depth.get()).toBe(2)
  port.back()
  expect(port.depth.get()).toBe(1)
  expect(playSaved.get()).toBe(true)
  port.command('apple')
  expect(playSaved.get()).toBe(false)
  expect(port.memory().items).toEqual({ apple: 1 })
  expect(state.tick).toBe(0)
  feed.frame(() => [idle, idle])
  feed.frame(toggle)
  expect(signals).toEqual(['hud.peek', 'resume', 'hud.peek'])
  expect(port.open.get()).toBeNull()
  const inputs = feed.next(() => [idle, idle])
  expect(inputs[1]?.commands).toEqual([{ name: 'apple' }])
  step(game, state, inputs)
  expect(port.memory(1).items).toEqual({ apple: 1 })
  events.emit('feedback', [{ type: 'screen', open: 'shop', id: 'smith' }])
  expect(holders.held.get()).toEqual(['screen'])
  view.set({ kind: 'replay' })
  feed.next(peek)
  expect(signals).toHaveLength(3)
  expect(port.open.get()).toBeNull()
  expect(port.show({ type: 'select', id: 'pack', player: 1 })).toBe(false)
  own.destroy()
})

test('a fifth command waits a tick while a held feed suppresses gameplay controls', () => {
  const holders = createPauseHolders()
  const feed = commandFeed(createFeed(), { own: createSimulationHost(), holders })
  holders.set('select', true)
  for (const name of ['one', 'two', 'three', 'four', 'five']) feed.enqueue(0, { name })

  const first = feed.next(read)[0]!
  expect(first.down).toEqual([])
  expect(first.commands?.map((command) => command.name)).toEqual(['one', 'two', 'three', 'four'])
  expect(feed.next(read)[0]?.commands).toEqual([{ name: 'five' }])
  holders.set('select', false)
  expect(feed.next(read)).toEqual(read())
})

test('the joining player can open Select and send commands with a single local input', () => {
  const own = createSimulationHost()
  const holders = createPauseHolders()
  const feed = commandFeed(createFeed(), { own, holders, place: () => 2 })
  const local = [{ down: ['select'], sticks: {} }]
  feed.watch((inputs) => holders.set('select', !!inputs[2]?.down.includes('select')))
  feed.enqueue(2, { name: 'apple' })
  expect(feed.next(() => local)[2]).toEqual({ ...idle, commands: [{ name: 'apple' }] })
  expect(holders.free()).toBe(false)
  expect(local).toEqual([{ down: ['select'], sticks: {} }])
  own.destroy()
})

test('B62: local and corrected online notices reach the page once with every field', () => {
  const own = createSimulationHost()
  const clock = handClock()
  const parts = createParts(clock)
  const settings = createSettings({ get: () => null, set: () => {}, remove: () => {} }, 'test', ['en'], {
    languages: ['en'],
    lessMotion: false,
    moreContrast: false,
    fontPx: 16,
  })
  const sound = connectSound({
    own,
    settings: { get: settings.all, subscribe: settings.subscribe },
    sounds: [],
    read: async () => new Blob(),
    arrived: () => {},
    canBuzz: false,
    popup: parts.say,
    feedback: () => {},
  })
  const details = { icon: 'coin', count: 2, fills: { name: 'gold' }, player: 1 }
  const ask = (simulation: Simulation) => notice(simulation, 'found', details)
  ask(testSimulation(own))
  sound.frame()
  expect(parts.popups.get()).toEqual([{ id: 1, word: 'found', ...details }])
  clock.run(5000)
  const peer = createRollbackSession(
    {
      init: () => ({}),
      update: (state, _inputs, simulation) => {
        if (state.tick === 3) ask(simulation)
        return state
      },
    },
    { players: 2, seed: 1 },
    { place: 0, effects: (effects) => emit(testSimulation(own), effects) },
  )
  for (let index = 0; index < 6; index++) peer.advance(() => idle)
  peer.receive({ type: 'inputs', place: 1, from: 2, list: [{ down: ['jump'], sticks: {} }], at: 0 })
  peer.advance()
  expect(peer.rollbacks).toBe(1)
  sound.frame()
  expect(parts.popups.get()).toEqual([{ id: 2, word: 'found', ...details }])
  peer.context.destroy()
  own.destroy()
})

test('B65: the page loads a Select file through the same kinds as check', async () => {
  const files: Record<string, unknown> = {
    'automata.json': {
      format: 1,
      id: 'shop',
      name: 'Shop',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      assets: [],
      content: [
        { kind: 'flow', id: 'flow', path: 'screens/flow.json' },
        { kind: 'select', id: 'pack', path: 'screens/pack.json' },
      ],
    },
    'screens/flow.json': {
      format: 1,
      id: 'flow',
      kind: 'flow',
      start: 'play',
      screens: { play: { play: true, select: 'pack', on: {} } },
    },
    'screens/pack.json': select,
  }
  const loaded = await loadFiles(async (path) => JSON.stringify(files[path]))
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  expect(loaded.value.ofKind('select')).toEqual([select])
})

test('debug hold alone leaves frame input buffered and preserves live input on step', () => {
  const own = createSimulationHost()
  const holders = createPauseHolders()
  const feed = commandFeed(createFeed(), { own, holders })
  let reads = 0
  const watched: unknown[] = []
  feed.watch((inputs) => watched.push(inputs))
  holders.set('debug', true)
  feed.frame(() => {
    reads++
    return [{ down: ['down'], sticks: {} }]
  })
  expect(reads).toBe(0)
  expect(watched).toEqual([])
  expect(feed.next(() => [{ down: ['down'], sticks: { move: [1, 0] } }])).toEqual([
    { down: ['down'], sticks: { move: [1, 0] } },
  ])
  own.destroy()
})

test('C48: show the lowest local talk and exclude remote holds and presses', () => {
  const story = storyPort()
  const state = newStateForTalk()
  const game = { holds: () => true }
  story.draw(game, state, 'game.story')
  expect(story.talk.get()?.player).toBe(0)
  delete state.game.story.open[0]
  story.draw(game, state, 'game.story')
  expect(story.talk.get()?.player).toBe(1)
  story.draw(game, state, 'game.story', 0)
  expect(story.talk.get()).toBeNull()
  story.watch(
    [
      { down: ['use'], sticks: {} },
      { down: ['use'], sticks: {} },
    ],
    0,
  )
  expect(story.pressed('use', 1)).toBe(false)
  expect(story.pressed('use', 0)).toBe(true)
  expect(story.pressed('use', 0)).toBe(false)
})

function newStateForTalk() {
  const open: Record<number, { words: string }> = { 0: { words: 'first' }, 1: { words: 'second' } }
  const game = { story: { open } }
  return { game, players: [{ id: 1 }, { id: 0 }] } as State<typeof game>
}

test('conversation screens open on release and are discarded when leaving play', () => {
  const own = createSimulationHost()
  const story = storyPort()
  const view = atom<View>({ kind: 'play' })
  const events = createEvents()
  const game: Game<Record<string, never>> = { init: () => ({}), update: (state) => state }
  const state = newState(game, { players: 2, seed: 1 }, own)
  const holders = createPauseHolders()
  const port = wireGame({
    own,
    game,
    story,
    view,
    events,
    page: {},
    feed: commandFeed(createFeed(), { own, holders }),
    screens: createGameScreens({ holders, allowed: () => view.get().kind === 'play', tabs: () => 1 }),
    session: { state: () => state, reader: undefined, online: undefined, playSaved: atom(true) },
    select: () => undefined,
  })
  try {
    for (const open of ['shop', 'crafting'] as const) {
      story.held.set(true)
      events.emit('feedback', [{ type: 'screen', open, id: 'smith', player: 1 }])
      expect(port.open.get()).toBeNull()
      story.held.set(false)
      expect(port.open.get()).toEqual({ type: open, id: 'smith', player: 1 })
      port.close()
    }
    story.held.set(true)
    events.emit('feedback', [{ type: 'screen', open: 'shop', id: 'smith' }])
    view.set({ kind: 'none' })
    view.set({ kind: 'play' })
    story.held.set(true)
    story.held.set(false)
    expect(port.open.get()).toBeNull()
  } finally {
    own.destroy()
  }
})

test('C49: a story hold refuses Select by command and by key until a fresh press', () => {
  const own = createSimulationHost()
  let held = true
  const game: Game<Record<string, never>> = { init: () => ({}), update: (state) => state, holds: () => held }
  const state = newState(game, { players: 1, seed: 1 }, own)
  const holders = createPauseHolders()
  const feed = commandFeed(createFeed(), { own, holders })
  const port = wireGame({
    own,
    game,
    feed,
    events: createEvents(),
    view: atom<View>({ kind: 'play' }),
    page: {},
    screens: createGameScreens({ holders, allowed: () => true, tabs: () => 1 }),
    session: { state: () => state, reader: undefined, online: undefined, playSaved: atom(true) },
    select: () => ({ ...select, tabs: [...select.tabs] }),
  })
  const key = [{ ...idle, down: ['select'] }]
  port.frame()
  expect(port.show({ type: 'select', id: 'pack', player: 0 })).toBe(false)
  feed.next(() => key)
  expect(port.open.get()).toBeNull()
  held = false
  port.frame()
  feed.next(() => key)
  expect(port.open.get()).toBeNull()
  feed.next(() => [idle])
  feed.next(() => key)
  expect(port.open.get()?.type).toBe('select')
  own.destroy()
})

test('a custom asset reader keeps the original Blob and checks its digest in development', async () => {
  const file = new Blob(['abc'], { type: 'audio/wav' })
  const row = {
    id: 'bell',
    kind: 'sound',
    path: 'bell.wav',
    sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  } as const
  const verified = checkedReader(async () => file, [row])
  expect(await verified(row.path)).toBe(file)
  const stale = checkedReader(async () => new Blob(['abd']), [row])
  await expect(stale(row.path)).rejects.toThrow('SHA-256 does not match bell')
})
