import { roomSession } from '../../../src/room/session.ts'
import { localInput } from '../../../src/local-input/local.ts'
import { createParts } from '../../../src/parts/parts.ts'
import { createFlow } from '../../../src/round/flow.ts'
import { roomNavigation } from '../../../src/navigation/navigation.ts'
import * as transport from '../../../src/online/transport.ts'
import type { RoomListener } from '../../../src/online/protocol.ts'
import * as core from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { createLife, keepDeaths, kill } from '../../../../extensions/src/entries/life.ts'
import {
  createLevels,
  reachCheckpoint,
  updateLevels,
  useDoor,
  canAutosave,
} from '../../../../extensions/src/entries/levels.ts'
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import {
  Events,
  type Game,
  requestLoad,
  type KeyValue,
  buzz,
  checkpoint,
  content,
  createSimulationHost,
  createFeed,
  defineGame,
  engineFor,
  gameFromPlan,
  lose,
  position2D,
  createSaves,
  cue,
  hashState,
  hostOf,
  loadEpisode,
  loadGame,
  observe,
  playMusic,
  playSound,
  popup,
  replaceContent,
  set,
  slowMotion,
  takeBuzzes,
  takePopups,
  takeSounds,
  win,
} from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { createEvents } from '../../../src/events/bus.ts'
import * as input from '../../../src/play-input/input.ts'
import { createSession } from '../../../src/play/session.ts'

// Step 5: the play session counts play time (criterion 1), takes a picture with each save (2), saves the Autosave at a
// checkpoint and never on pause (13b, D6, D7), saves by hand into Save 1 to 3 (13), deletes (13a) and keeps whether
// play is saved (13b).

Object.assign(globalThis, { window: { addEventListener() {} } })

type Plain = { score: number }
/** What the next step does: nothing, call `checkpoint()` (twice), or call it and win on the same step. */
let next: 'none' | 'checkpoint' | 'win' = 'none'
const game: Game<Plain> = {
  init: () => ({ score: 0 }),
  update(state, _inputs, simulation) {
    if (next !== 'none') {
      state.game.score = state.game.score + 1
      checkpoint(simulation)
      checkpoint(simulation)
    }
    if (next === 'win') win(simulation)
    return state
  },
}

const memory = (
  refuse: (key: string, value: string) => boolean = () => false,
): KeyValue & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      if (refuse(key, value)) throw new Error('QuotaExceededError')
      data.set(key, value)
    },
    remove: (key) => void data.delete(key),
  }
}

const picture = 'data:image/jpeg;base64,QUJD'
function make(
  store = memory(),
  shot: () => string | undefined = () => picture,
  more: Pick<Parameters<typeof createSession<Plain>>[0], 'episodes' | 'readEpisode' | 'seats'> & {
    game?: Game<Plain>
    keepsRounds?: boolean
    own?: ReturnType<typeof createSimulationHost>
    runEnded?(): void
  } = {},
) {
  return sessionFor(more.game ?? game, store, more, shot)
}

function sessionFor<GameState>(
  playedGame: Game<GameState>,
  store = memory(),
  more: Pick<
    Parameters<typeof createSession<GameState>>[0],
    'episodes' | 'readEpisode' | 'seats' | 'keepsRounds' | 'prepareLoad' | 'flush' | 'saved' | 'online'
  > & {
    own?: ReturnType<typeof createSimulationHost>
    runEnded?(): void
  } = {},
  shot: () => string | undefined = () => picture,
) {
  const events = createEvents()
  const saved: string[] = []
  events.on('saved', ({ slot }) => saved.push(slot))
  const drawn: unknown[] = []
  const progress: number[] = []
  const saves = createSaves(store, 'game', () => Date.now())
  const own = more.own ?? createSimulationHost()
  made.push(own)
  const session = createSession({
    game: playedGame,
    online: more.online,
    ...(more.flush && { flush: more.flush }),
    ...(more.saved && { saved: more.saved }),
    prepareLoad: more.prepareLoad,
    ...(more.keepsRounds !== undefined && { keepsRounds: more.keepsRounds }),
    episodes: more.episodes,
    ...(more.seats ? { seats: more.seats } : {}),
    ...(more.runEnded ? { runEnded: more.runEnded } : {}),
    ...(more.readEpisode ? { readEpisode: more.readEpisode } : {}),
    own,
    stage: {
      rendererName: () => 'test',
      canvas: { addEventListener() {}, style: {} } as unknown as HTMLCanvasElement,
      pointAt: () => [0, 0],
      timeUpdate() {},
      draw: (_game, state, share = 1) => {
        drawn.push(structuredClone(state))
        progress.push(share)
      },
      visibleArea: () => ({ left: 0, top: 0, width: 640, height: 360 }),
    },
    controls: undefined,
    bindings: [],
    saves,
    feed: createFeed(),
    events,
    setState() {},
    loaded() {},
    picture: (draw) => {
      draw()
      return shot()
    },
  })
  return { session, saves, store, saved, drawn, progress, own }
}

// Each session has its own world, and a test run may hold only so many worlds: each test lets go of its own.
const made: ReturnType<typeof createSimulationHost>[] = []
beforeEach(() => void (next = 'none'))
afterEach(() => {
  for (const own of made.splice(0)) own.destroy()
})

test('device recovery stops the old reader and pointer before listening on the replacement stage', () => {
  const calls: string[] = []
  const listen = input.playInput
  const watch = spyOn(input, 'playInput').mockImplementation((stage, _, bindings) => {
    calls.push('listen')
    const current = listen(stage, { format: 1, id: 'game', actions: [], players: [{}] }, bindings)
    spyOn(current.reader!, 'stop').mockImplementation(() => void calls.push('reader.stop'))
    spyOn(current.pointer, 'stop').mockImplementation(() => void calls.push('pointer.stop'))
    return current
  })
  try {
    const { session } = make()
    session.reconnect()
    expect(calls).toEqual(['listen', 'reader.stop', 'pointer.stop', 'listen'])
  } finally {
    watch.mockRestore()
  }
})

test('play time: a new game starts at 0, each step counts one, a retry keeps counting, a load takes the save', async () => {
  const { session, saves } = make()
  session.newGame()
  expect(session.played()).toBe(0)
  for (let i = 0; i < 3; i += 1) session.advance()
  expect(session.played()).toBe(3)
  expect(session.saveInto('1')).toBe(true)
  expect(saves.aboutOf('1').played).toBe(3)
  session.retry()
  session.advance()
  expect(session.played()).toBe(4)
  expect((await session.load('1')).ok).toBe(true)
  expect(session.played()).toBe(3)
  session.newGame()
  expect(session.played()).toBe(0)
})

test('a new game, a retry and a load each tell the renderer that the last run ended, and a step does not', async () => {
  let ended = 0
  const { session } = make(undefined, undefined, { runEnded: () => void ended++ })
  async function ends(work: () => unknown) {
    const before = ended
    await work()
    return ended > before
  }
  expect(await ends(session.newGame)).toBe(true)
  expect(await ends(session.advance)).toBe(false)
  expect(await ends(() => session.saveInto('1'))).toBe(false)
  expect(await ends(session.retry)).toBe(true)
  expect(await ends(() => session.load('1'))).toBe(true)
  expect(await ends(() => session.load('2'))).toBe(false) // An empty slot leaves the game as it is.
})

test('played never reaches the state: the hash is the same as a session that counts nothing', () => {
  const { session } = make()
  session.newGame()
  session.advance()
  const { played: _played, ...plain } = { ...session.state(), played: session.played() }
  expect(hashState(session.state() as never)).toBe(hashState(plain as never))
  expect(Object.keys(session.state())).not.toContain('played')
})

test('a step that called checkpoint() saves the Autosave once, with its picture and play time, and the sign hears it', () => {
  const { session, saves, saved, drawn } = make()
  session.newGame()
  session.advance()
  expect(saves.list()).toEqual([])
  next = 'checkpoint'
  session.advance()
  expect(saved).toEqual(['auto'])
  expect(drawn.length).toBe(1)
  const [row] = saves.list()
  expect(row).toMatchObject({ slot: 'auto', played: 2, picture })
  // Save 1 to 3 are never written by the game itself (D6).
  expect(saves.list().map((one) => one.slot)).toEqual(['auto'])
})

test('a step that calls checkpoint() and wins saves nothing', () => {
  const { session, saves, saved } = make()
  session.newGame()
  next = 'win'
  session.advance()
  expect(session.state().outcome).toBe('win')
  expect(saves.stateOf('auto')).toBe('empty')
  expect(session.canPlus()).toBe(false)
  expect(saves.list()).toEqual([])
  expect(saved).toEqual([])
})

test('a new game takes no slot, and Save 1 to 3 stay what the player put there after many checkpoints', () => {
  const { session, saves, store } = make()
  session.newGame()
  session.advance()
  expect(session.saveInto('2')).toBe(true)
  const kept = store.data.get('automata:game:save:2')
  session.newGame()
  next = 'checkpoint'
  for (let i = 0; i < 5; i += 1) session.advance()
  expect(store.data.get('automata:game:save:2')).toBe(kept)
  expect(saves.list().map((one) => one.slot)).toEqual(['auto', '2'])
})

test('saveInto writes one slot and leaves the others and the Autosave; it never takes the Autosave', () => {
  const { session, saves, saved } = make()
  session.newGame()
  session.advance()
  expect(session.saveInto('auto')).toBe(false)
  expect(session.saveInto('9')).toBe(false)
  expect(session.saveInto('3')).toBe(true)
  expect(saves.list().map((one) => one.slot)).toEqual(['3'])
  expect(saved).toEqual(['3'])
})

test('a save from a newer version is never written over by saveInto', () => {
  const { session, store } = make()
  const newer = JSON.stringify({ format: 1, id: 'game-1', game: 'game', version: 9, savedAt: 1, tick: 1, state: {} })
  store.data.set('automata:game:save:1', newer)
  session.newGame()
  expect(session.saveInto('1')).toBe(false)
  expect(store.data.get('automata:game:save:1')).toBe(newer)
})

test('a store that refuses big values keeps the save without its picture; one that refuses all keeps nothing', () => {
  const big = make(memory((_key, value) => value.includes('data:image')))
  big.session.newGame()
  expect(big.session.saveInto('1')).toBe(true)
  expect(big.saves.list()[0]?.picture).toBeUndefined()
  expect(big.session.cannotKeep.get()).toBe(false)

  const none = make(memory((key) => key.includes(':save:')))
  none.session.newGame()
  none.session.advance()
  expect(none.session.saveInto('1')).toBe(false)
  expect(none.saved).toEqual([])
  expect(none.session.cannotKeep.get()).toBe(true)
  next = 'checkpoint'
  none.session.advance()
  expect(none.saved).toEqual([])
  expect(none.session.cannotKeep.get()).toBe(true)
})

test('a failed save by hand leaves the old save in that slot as it was', () => {
  let refusing = false
  const { session, store } = make(memory(() => refusing))
  session.newGame()
  session.saveInto('1')
  const kept = store.data.get('automata:game:save:1')
  session.advance()
  refusing = true
  expect(session.saveInto('1')).toBe(false)
  expect(store.data.get('automata:game:save:1')).toBe(kept)
})

test('a save with no picture (the canvas could not be read) is still written', () => {
  const { session, saves } = make(memory(), () => undefined)
  session.newGame()
  expect(session.saveInto('1')).toBe(true)
  expect(saves.list()[0]?.picture).toBeUndefined()
})

test('whether play is saved: a new game is, a step is not, a checkpoint or a save by hand is again, so is a load', async () => {
  const { session } = make()
  session.newGame()
  expect(session.playSaved.get()).toBe(true)
  session.advance()
  expect(session.playSaved.get()).toBe(false)
  next = 'checkpoint'
  session.advance()
  expect(session.playSaved.get()).toBe(true)
  next = 'none'
  session.advance()
  expect(session.playSaved.get()).toBe(false)
  session.saveInto('1')
  expect(session.playSaved.get()).toBe(true)
  session.advance()
  expect((await session.load('1')).ok).toBe(true)
  expect(session.playSaved.get()).toBe(true)
  session.advance()
  session.forget()
  expect(session.playSaved.get()).toBe(true)
})

test('remove empties one slot and tells the list; the menu has no save once the last is gone', () => {
  const { session, saves } = make()
  session.newGame()
  session.saveInto('1')
  const changes = session.savesChanged.get()
  expect(session.hasSave.get()).toBe(true)
  expect(session.remove('1')).toBe(true)
  expect(saves.list()).toEqual([])
  expect(session.savesChanged.get()).toBeGreaterThan(changes)
  expect(session.hasSave.get()).toBe(false)
  expect(session.remove('9')).toBe(false)
})

// Step 8 criteria 9, 12, 15 and 24: a round is kept only for a game that can show it, and a replay of it is exact,
// hears only what D5 lets through, and saves nothing.

/** Counts its ticks; asks for a sound, music, a cue, a buzz and a pop-up every step; marks ticks 10 and 20; wins at 50. */
const counter: Game<Plain> = {
  init: () => ({ score: 0 }),
  update(state, _inputs, simulation) {
    state.game.score = state.game.score + 1
    playSound(simulation, 'point')
    playMusic(simulation, 'music')
    cue(simulation, 'step')
    buzz(simulation, 10)
    popup(simulation, 'hello')
    if (state.game.score === 10 || state.game.score === 20) checkpoint(simulation)
    if (state.game.score === 30) slowMotion(simulation, 0.5)
    if (state.game.score === 50) win(simulation)
    return state
  },
}
const round = (more: { keepsRounds?: boolean } = {}) => make(memory(), () => picture, { game: counter, ...more })
const playTo = (session: ReturnType<typeof round>['session']): void => {
  while (session.state().outcome === null) session.advance()
}

test('no watch-replay button: no round is begun, nothing is noted and no Memento is made', () => {
  const recordRound = spyOn(core, 'recordRound')
  try {
    for (const options of [{}, { keepsRounds: false }]) {
      const { session } = round(options)
      session.newGame()
      playTo(session)
      expect(recordRound).not.toHaveBeenCalled()
      expect(session.hasReplay.get()).toBe(false)
      expect(session.replay()).toBeUndefined()
    }
    const kept = round({ keepsRounds: true })
    kept.session.newGame()
    playTo(kept.session)
    expect(recordRound).toHaveBeenCalled()
    expect(kept.session.replay()?.last).toBe(50)
  } finally {
    recordRound.mockRestore()
  }
})

test('a round after a win, with its marks; a second round replaces the first', () => {
  const { session } = round({ keepsRounds: true })
  session.newGame()
  expect(session.hasReplay.get()).toBe(false)
  playTo(session)
  expect(session.hasReplay.get()).toBe(true)
  const first = session.replay()
  expect(first?.marks).toEqual([10, 20])
  expect([first?.first, first?.last]).toEqual([0, 50])
  session.retry()
  expect(session.hasReplay.get()).toBe(false)
  for (let n = 0; n < 5; n += 1) session.advance()
  playTo(session)
  expect(session.replay()?.last).toBe(50)
  expect(session.replay()).not.toBe(first)
})

test('a round begun by a load replays from the load', async () => {
  const { session } = round({ keepsRounds: true })
  session.newGame()
  for (let n = 0; n < 12; n += 1) session.advance()
  expect(session.saveInto('1')).toBe(true)
  session.newGame()
  expect((await session.load('1')).ok).toBe(true)
  playTo(session)
  expect(session.replay()?.first).toBe(12)
  expect(session.replay()?.marks).toEqual([20])
})

test('a replay steps the round again exactly: the end is the round own hash, and closing puts the game back', () => {
  const { session } = round({ keepsRounds: true })
  session.newGame()
  playTo(session)
  const end = hashState(session.state())
  const played = session.played()
  const port = session.replay()
  if (!port) throw new Error('no round kept')
  port.seek(port.first)
  expect(session.state().tick).toBe(0)
  for (let n = 0; n < 25; n += 1) port.step()
  expect(session.state().game.score).toBe(25)
  port.seek(40)
  for (let n = 0; n < 10; n += 1) port.step()
  expect(session.state().tick).toBe(50)
  expect(hashState(session.state())).toBe(end)
  expect(session.same()).toBe(true)
  port.seek(3)
  port.close()
  expect(hashState(session.state())).toBe(end)
  expect(session.played()).toBe(played)
})

test('a round that does not play back the same (Math.random): one warning at its end, naming a clock and Math.random', () => {
  // A stand-in for a game that reads Math.random: each run of its steps gives another score.
  let draw = 0
  const chancy: Game<Plain> = {
    init: () => ({ score: 0 }),
    update(state, _inputs, simulation) {
      draw += 1
      state.game.score = state.game.score + draw
      if (state.tick >= 20) win(simulation)
      return state
    },
  }
  const { session } = make(memory(), () => picture, { game: chancy, keepsRounds: true })
  session.newGame()
  playTo(session)
  const port = session.replay()
  if (!port) throw new Error('no round kept')
  const warned: string[] = []
  const real = console.warn
  console.warn = (line: string) => void warned.push(line)
  try {
    port.seek(port.first)
    while (session.state().tick < port.last) port.step()
  } finally {
    console.warn = real
  }
  expect(session.same()).toBe(false)
  expect(warned).toHaveLength(1)
  expect(warned[0]).toContain('clock')
  expect(warned[0]).toContain('Math.random')
  port.close()
})

test('what a replay does not do (D5): at Normal only the sounds and cues go on; never music, buzzes, pop-ups, saves', () => {
  const { session, own, saved, saves } = round({ keepsRounds: true })
  session.newGame()
  playTo(session)
  for (const drain of [takeSounds, takeCues, takeBuzzes, takePopups]) drain(testSimulation(own))
  const before = JSON.stringify(saves.list())
  const port = session.replay()
  if (!port) throw new Error('no round kept')
  port.seek(port.first)
  saved.length = 0
  port.step()
  port.step()
  port.drain(true)
  expect(takeSounds(testSimulation(own))).toEqual([
    { id: 'point', options: {} },
    { id: 'point', options: {} },
  ])
  expect(takeCues(testSimulation(own))).toHaveLength(2)
  expect(takeBuzzes(testSimulation(own))).toEqual([])
  expect(takePopups(testSimulation(own))).toEqual([])
  for (let n = 0; n < 15; n += 1) port.step()
  port.drain(false)
  for (const drain of [takeSounds, takeCues, takeBuzzes, takePopups]) expect(drain(testSimulation(own))).toEqual([])
  // Two checkpoints were stepped through, and still nothing was saved.
  expect(saved).toEqual([])
  expect(JSON.stringify(saves.list())).toBe(before)
})

test('the slow moment a game asks for is taken after each step, in play and in a replay; a jump clears it', () => {
  const { session } = round({ keepsRounds: true })
  session.newGame()
  for (let n = 0; n < 30; n += 1) session.advance()
  expect(session.slow()).toBe(0.5)
  session.advance()
  expect(session.slow()).toBe(1)
  playTo(session)
  const port = session.replay()
  if (!port) throw new Error('no round kept')
  port.seek(29)
  port.step()
  expect(session.slow()).toBe(0.5)
  port.seek(10)
  expect(session.slow()).toBe(1)
})

// Step 9 criterion 7: a good change is taken on the next frame; the `reload` group runs once, between two steps of
// play (a change made in pause runs it on resume), never for a menu; the kept round is dropped; nothing is saved.

const levelFile = (speed: number) => JSON.stringify({ format: 1, id: 'level', kind: 'level', speed })
const files: Record<string, string> = {
  'automata.json': JSON.stringify({
    format: 1,
    id: 'live-game',
    name: 'Live game',
    size: [320, 180],
    languages: ['en'],
    start: 'menu',
    content: [{ id: 'level', kind: 'level', path: 'content/level.json' }],
    assets: [],
  }),
  'content/level.json': levelFile(1),
}
/** Counts its `reload` runs and saves at each one, to show nothing is written; wins at 20 for a kept round. */
let reloads = 0
const live: Game<Plain> = {
  ...counter,
  systems: {
    reload: [
      set('count', [
        (state, _inputs, simulation) => {
          reloads += 1
          state.game.score = content<{ speed: number }>(hostOf(state), 'level').speed
          checkpoint(simulation)
        },
      ]),
    ],
  },
}
async function liveSession() {
  reloads = 0
  const one = make(memory(), () => picture, { game: live, keepsRounds: true })
  const loaded = await loadGame((path) => Promise.resolve(files[path] ?? ''), one.own)
  if (!loaded.ok) throw new Error('the live game did not load')
  return one
}

test('a change taken in play runs reload once, before the next step, and drops the kept round; nothing is saved', async () => {
  const { session, own, saved } = await liveSession()
  session.newGame()
  playTo(session)
  expect(session.hasReplay.get()).toBe(true)
  session.retry()
  session.advance()
  // The round played to its win autosaved at its checkpoints; from here, nothing more is written.
  const before = saved.length
  expect(replaceContent('level', levelFile(70), own).ok).toBe(true)
  session.takeChanges()
  expect(reloads).toBe(0)
  session.advance()
  expect(reloads).toBe(1)
  // The reload set the score to 70 (past the game's own checkpoints); the step after it counted one more.
  expect(session.state().game.score).toBe(71)
  session.advance()
  session.takeChanges()
  session.advance()
  expect(reloads).toBe(1)
  expect(saved).toHaveLength(before)
  expect(session.hasReplay.get()).toBe(false)
})

test('a change on the end screen drops the kept round at once', async () => {
  const { session, own } = await liveSession()
  session.newGame()
  playTo(session)
  expect(session.hasReplay.get()).toBe(true)
  replaceContent('level', levelFile(3), own)
  session.takeChanges()
  expect(session.hasReplay.get()).toBe(false)
  expect(session.replay()).toBeUndefined()
})

test('a change made in pause runs reload once on resume; one made on a menu never runs it', async () => {
  const { session, own } = await liveSession()
  session.newGame()
  session.advance()
  // Paused: frames are drawn, no step runs.
  replaceContent('level', levelFile(5), own)
  session.takeChanges()
  session.takeChanges()
  expect(reloads).toBe(0)
  session.advance()
  expect(reloads).toBe(1)
  // Main menu, then a change, then a new game: the new game starts from the new file; no reload runs.
  session.forget()
  replaceContent('level', levelFile(9), own)
  session.takeChanges()
  session.newGame()
  session.advance()
  expect(reloads).toBe(1)
})

test('a change before the first tick starts the same game again from the new file', async () => {
  const { session, own } = await liveSession()
  session.newGame()
  const { seed } = session.state()
  const old = session.state()
  replaceContent('level', levelFile(5), own)
  session.takeChanges()
  expect(session.state()).not.toBe(old)
  expect(session.state()).toMatchObject({ tick: 0, seed })
  session.advance()
  expect(reloads).toBe(0)
})

test('observers of contentReloaded hear every file changed since the last step, once', async () => {
  const heard: (readonly string[])[] = []
  const definition = defineGame({
    start: () => ({ score: 0 }),
    observers: [observe(Events.contentReloaded, (_simulation, { ids }) => void heard.push(ids))],
  })
  const { plan } = await engineFor(definition).build({ content: null })
  const { session, own } = make(memory(), () => picture, { game: gameFromPlan(definition, plan) })
  const two = { ...JSON.parse(files['automata.json']!) }
  two.content.push({ id: 'level-2', kind: 'level', path: 'content/level-2.json' })
  const file = (id: string, speed: number) => levelFile(speed).replace('"level"', `"${id}"`)
  const read = async (path: string) =>
    ({ ...files, 'automata.json': JSON.stringify(two), 'content/level-2.json': file('level-2', 1) })[path] ?? ''
  expect((await loadGame(read, own)).ok).toBe(true)
  session.newGame()
  session.advance()
  replaceContent('level', levelFile(5), own)
  session.takeChanges()
  replaceContent('level-2', file('level-2', 6), own)
  session.takeChanges()
  expect(heard).toEqual([])
  session.advance()
  session.advance()
  expect(heard).toEqual([['level', 'level-2']])
})

test('no change, no reload: frames that take nothing run nothing and keep the round', async () => {
  const { session } = await liveSession()
  session.newGame()
  playTo(session)
  session.takeChanges()
  expect(reloads).toBe(0)
  expect(session.hasReplay.get()).toBe(true)
})

// Step 9 criterion 11 (plan audit I3): under `later: true` only the first episode is read before the session; New
// game, Continue into episode two and the next episode each read their episode's file once, before its state is made.

const episodesFile = {
  format: 1,
  id: 'episodes',
  kind: 'episodes',
  episodes: [
    { id: 'one', name: 'One', status: 'out' },
    { id: 'two', name: 'Two', status: 'out' },
  ],
  editions: [{ id: 'standard', name: 'Standard', opens: [] }],
}
const inEpisodes: Record<string, string> = {
  'automata.json': JSON.stringify({
    format: 1,
    id: 'episode-game',
    name: 'Episode game',
    size: [320, 180],
    languages: ['en'],
    start: 'menu',
    content: [
      { id: 'episodes', kind: 'episodes', path: 'content/episodes.json' },
      { id: 'level-one', kind: 'level', path: 'content/one.json', episode: 'one' },
      { id: 'level-two', kind: 'level', path: 'content/two.json', episode: 'two' },
    ],
    assets: [],
  }),
  'content/episodes.json': JSON.stringify(episodesFile),
  'content/one.json': JSON.stringify({ format: 1, id: 'level-one', kind: 'level', speed: 1 }),
  'content/two.json': JSON.stringify({ format: 1, id: 'level-two', kind: 'level', speed: 2 }),
}
/** Reads its episode's level in `init` and in a start system, and wins on its first step so the next episode opens. */
type Reader = Plain & { episode: string }
const reader: Game<Reader> = {
  init: (start, _world, host) => ({
    episode: start.episode ?? 'one',
    score: content<{ speed: number }>(host, `level-${start.episode ?? 'one'}`).speed,
  }),
  update: (state, _inputs, simulation) => (win(simulation), state),
  systems: { start: [set('read', [(state) => void content(hostOf(state), `level-${state.game.episode}`)])] },
}

test('episode files are read when their episode starts, each once, and never before its state is made', async () => {
  const fetched: string[] = []
  const read = (path: string): Promise<string> => (fetched.push(path), Promise.resolve(inEpisodes[path] ?? ''))
  const twos = (): number => fetched.filter((path) => path === 'content/two.json').length
  const own = createSimulationHost()
  if (!(await loadGame(read, own, { later: true })).ok) throw new Error('the episode game did not load')
  expect(twos()).toBe(0)
  // The shell reads the first episode before it makes the session, whose first state is made at once.
  expect((await loadEpisode(read, 'one', own)).ok).toBe(true)
  const edition = { id: 'standard', name: 'Standard', opens: [] }
  const { session } = make(memory(), () => picture, {
    game: reader as unknown as Game<Plain>,
    own,
    episodes: { file: episodesFile as never, edition: edition as never },
    readEpisode: (episode) => loadEpisode(read, episode, own),
  })
  session.newGame()
  expect(session.state().game.score).toBe(1)
  session.advance()
  expect(twos()).toBe(0)
  // The next episode reads its file, once, before its state is made.
  expect(await session.nextEpisode()).toBe(true)
  expect(session.state().game.score).toBe(2)
  expect(twos()).toBe(1)
  // Continue into episode two (the Autosave the next episode wrote), then New game, then the next episode again.
  expect((await session.load('auto')).ok).toBe(true)
  expect(session.episode()).toBe('two')
  session.newGame()
  session.advance()
  expect(await session.nextEpisode()).toBe(true)
  expect(twos()).toBe(1)
})

const read = (path: string): Promise<string> => Promise.resolve(inEpisodes[path] ?? '')
test('a fresh session continuing straight into episode two reads its file first', async () => {
  const store = memory()
  const edition = { id: 'standard', name: 'Standard', opens: [] }
  const begin = async () => {
    const own = createSimulationHost()
    await loadGame(read, own, { later: true })
    await loadEpisode(read, 'one', own)
    return make(store, () => picture, {
      game: reader as unknown as Game<Plain>,
      own,
      episodes: { file: episodesFile as never, edition: edition as never },
      readEpisode: (episode) => loadEpisode(read, episode, own),
    })
  }
  const first = await begin()
  first.session.newGame()
  first.session.advance()
  await first.session.nextEpisode()
  // A new page: only episode one is read; Continue reads two before the save is put back.
  const second = await begin()
  expect((await second.session.load('auto')).ok).toBe(true)
  expect(second.session.state().game.score).toBe(2)
  // Its start systems and its next steps read episode two's file: it is there.
  expect(content<{ speed: number }>(second.own, 'level-two').speed).toBe(2)
})

test('New game pressed while Continue is still being made ready: the fresh new game stays (spec edge case)', async () => {
  const store = memory()
  const edition = { id: 'standard', name: 'Standard', opens: [] }
  const episodes = { file: episodesFile as never, edition: edition as never }
  /** A new page; `wait` is what each read of an episode waits on first. */
  const setUp = async (wait: Promise<void>) => {
    const own = createSimulationHost()
    await loadGame(read, own, { later: true })
    await loadEpisode(read, 'one', own)
    const readEpisode = (episode: string) => wait.then(() => loadEpisode(read, episode, own))
    return make(store, () => picture, { game: reader as unknown as Game<Plain>, own, episodes, readEpisode })
  }
  const first = await setUp(Promise.resolve())
  first.session.newGame()
  first.session.advance()
  await first.session.nextEpisode()
  // A new page whose read of episode two is held: Continue is being made ready (a save in two) when New game is pressed.
  const { promise: held, resolve: letGo } = Promise.withResolvers<void>()
  const second = await setUp(held)
  const preparing = second.session.prepare('continue')
  second.session.newGame()
  const fresh = second.session.state()
  letGo()
  await preparing
  expect(second.session.state()).toBe(fresh)
  expect(second.session.episode()).toBe('one')
  expect(fresh.game.score).toBe(1)
})

// Step 9 criterion 13: a pick made ready on the menu is handed over by its press, and plays exactly as one made fresh.

/** Each step's score depends on the seed and the tick, so a different seed or a missed step shows in the hash. */
const drifter: Game<Plain> = {
  init: () => ({ score: 0 }),
  update: (state) => ((state.game.score = (state.game.score * 31 + state.seed + state.tick) % 100_003), state),
}
const at300 = (session: ReturnType<typeof make>['session']): string => {
  for (let n = 0; n < 300; n += 1) session.advance()
  return hashState(session.state() as never)
}
/** Runs `run` (and waits for it) with the clock that new seeds come from held at `now`. */
const atTime = async (now: number, run: () => unknown): Promise<void> => {
  const real = Date.now
  Date.now = () => now
  try {
    await run()
  } finally {
    Date.now = real
  }
}

test('a ready new game plays the same as a fresh one with its seed; its press makes no new state', async () => {
  let inits = 0
  const counted: Game<Plain> = { ...drifter, init: () => ((inits += 1), { score: 0 }) }
  const readied = make(memory(), () => picture, { game: counted })
  await atTime(5000, () => readied.session.prepare('new-game'))
  const before = inits
  readied.session.newGame()
  expect(inits).toBe(before)
  const fresh = make(memory(), () => picture, { game: counted })
  await atTime(5000, () => fresh.session.newGame())
  expect(at300(readied.session)).toBe(at300(fresh.session))
})

test('a ready Continue plays the same as a fresh load of the newest save', async () => {
  const store = memory()
  const first = make(store, () => picture, { game: drifter })
  first.session.newGame()
  for (let n = 0; n < 40; n += 1) first.session.advance()
  first.session.saveInto('2')
  const readied = make(store, () => picture, { game: drifter })
  await readied.session.prepare('continue')
  expect((await readied.session.load('2')).ok).toBe(true)
  const fresh = make(store, () => picture, { game: drifter })
  expect((await fresh.session.load('2')).ok).toBe(true)
  expect(readied.session.state().tick).toBe(40)
  expect(at300(readied.session)).toBe(at300(fresh.session))
})

test('a dropped pick, the other button, or play already begun: the press starts as today', async () => {
  let inits = 0
  const counted: Game<Plain> = { ...drifter, init: () => ((inits += 1), { score: 0 }) }
  const { session } = make(memory(), () => picture, { game: counted })
  await session.prepare('new-game')
  session.drop()
  let before = inits
  session.newGame()
  expect(inits).toBe(before + 1)
  // Play has begun: no pick is made ready any more.
  before = inits
  await session.prepare('new-game')
  expect(inits).toBe(before)
  // Ready for New game, Continue pressed: the save is read, not the ready state.
  const other = make(memory(), () => picture, { game: counted })
  other.session.saveInto('1')
  await other.session.prepare('new-game')
  for (let n = 0; n < 5; n += 1) other.session.advance()
  expect((await other.session.load('1')).ok).toBe(true)
  expect(other.session.state().tick).toBe(0)
})

test('a file changed live on the menu drops the ready pick', async () => {
  const one = make(memory(), () => picture, { game: drifter })
  await loadGame((path) => Promise.resolve(files[path] ?? ''), one.own)
  await one.session.prepare('new-game')
  const readyState = one.session.state()
  replaceContent('level', levelFile(4), one.own)
  one.session.takeChanges()
  one.session.newGame()
  expect(one.session.state()).not.toBe(readyState)
  // A change that lands just before the press, with no frame drawn between, is not missed either.
  const two = make(memory(), () => picture, { game: drifter })
  await loadGame((path) => Promise.resolve(files[path] ?? ''), two.own)
  await two.session.prepare('new-game')
  const stale = two.session.state()
  replaceContent('level', levelFile(6), two.own)
  two.session.newGame()
  expect(two.session.state()).not.toBe(stale)
})

const failed = (error: unknown): never => {
  throw error
}
function onlineMatch(
  check: (
    frame: FrameRequestCallback,
    receive: RoomListener['receive'],
    session: ReturnType<typeof sessionFor<Plain>>,
    flow: ReturnType<typeof createFlow>,
  ) => void,
) {
  const original = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    document: globalThis.document,
    navigator: globalThis.navigator,
  }
  let frame: FrameRequestCallback
  let receive: RoomListener['receive']
  const open = spyOn(transport, 'openTransport').mockImplementation((_loaders, _address, listener) => {
    receive = listener.receive
    return { send() {}, close() {} }
  })
  Object.assign(globalThis, {
    requestAnimationFrame(callback: FrameRequestCallback) {
      frame = callback
      return 1
    },
    document: { querySelector: () => null },
    navigator: {},
  })
  const own = createSimulationHost()
  const local = localInput(
    { least: 2, most: 2 },
    [],
    [],
    () => [],
    () => 0,
  )
  const online = roomSession(game, own, 'race', local, createParts(), { sameBrowser: true }, { get: () => false })
  try {
    const run = sessionFor(game, memory(), { own, online })
    const flow = createFlow({
      kind: 'flow',
      id: 'match',
      format: 1,
      start: 'menu',
      screens: {
        menu: { screen: 'menu', on: {} },
        game: { play: true, on: { win: 'ending' } },
        ending: { screen: 'ending', on: {} },
      },
    })
    const rooms = roomNavigation({ online, session: run.session, flow, local }, () => {})
    run.session.start({
      playing: () => flow.place().play,
      replay() {},
      speed: () => 1,
      drawn: rooms.sync,
      failed,
      ended(outcome) {
        if (!rooms.send(outcome)) flow.send(outcome)
      },
    })
    online.play.make()
    receive!({
      type: 'room',
      code: 'ABCD',
      place: 0,
      token: 'mine',
      count: 0,
      places: [0, 1].map((place) => ({ place, connected: true, ready: true })),
    })
    frame!(0)
    receive!({ type: 'start', seed: 42, most: 2, here: [0, 1] })
    check((time) => frame(time), receive!, run, flow)
  } finally {
    online.play.leave()
    open.mockRestore()
    Object.assign(globalThis, original)
  }
}

test('a frame between the room start and the first tick draws the new world', () => {
  onlineMatch((frame, _receive, { session, drawn }) => {
    frame(2)
    expect(drawn.at(-1)).toMatchObject({ seed: 42, tick: 0 })
    expect(session.online!.play.state).toBe(session.state())
  })
})

test('an online win waits for confirmed input, leaves the room and keeps the ending screen', () => {
  onlineMatch((frame, receive, { session }, flow) => {
    frame(2)
    frame(36)
    next = 'win'
    frame(54)
    expect(session.state().outcome).toBe('win')
    expect(flow.place().play).toBe(true)
    receive({ type: 'inputs', place: 1, from: 2, at: 0, list: [{ down: [], sticks: {} }] })
    frame(72)
    frame(90)
    expect(flow.place().screen).toBe('ending')
    expect(session.online!.play.lobby).toBeUndefined()
    expect(session.online!.play.play()?.end.tick).toBe(3)
  })
})

test('a ready pick is never drawn: the picture behind the menu stays until the press (critic B, I1)', async () => {
  const frames: FrameRequestCallback[] = []
  const real = globalThis.requestAnimationFrame
  const [realDocument, realNavigator] = [globalThis.document, globalThis.navigator]
  Object.assign(globalThis, {
    requestAnimationFrame: (run: FrameRequestCallback) => frames.push(run),
    document: { querySelector: () => null },
    navigator: {},
  })
  try {
    const { session, drawn } = make(memory(), () => picture, { game: drifter })
    session.start({ playing: () => false, replay() {}, speed: () => 1, ended() {}, drawn() {}, failed })
    const frame = (): void => frames.splice(0).forEach((run) => run(performance.now()))
    frame()
    frame()
    const before = drawn.length
    expect(before).toBeGreaterThan(0)
    await session.prepare('new-game')
    frame()
    frame()
    expect(drawn.length).toBe(before)
    session.newGame()
    frame()
    expect(drawn.length).toBeGreaterThan(before)
  } finally {
    Object.assign(globalThis, { requestAnimationFrame: real, document: realDocument, navigator: realNavigator })
  }
})

test('a dropped pick puts the menu game back: the next frame draws it, not the pick (critic B, R1, after a resize)', async () => {
  const frames: FrameRequestCallback[] = []
  const real = globalThis.requestAnimationFrame
  const [realDocument, realNavigator] = [globalThis.document, globalThis.navigator]
  Object.assign(globalThis, {
    requestAnimationFrame: (run: FrameRequestCallback) => frames.push(run),
    document: { querySelector: () => null },
    navigator: {},
  })
  try {
    const { session, drawn } = make(memory(), () => picture, { game: drifter })
    session.start({ playing: () => false, replay() {}, speed: () => 1, ended() {}, drawn() {}, failed })
    const frame = (): void => frames.splice(0).forEach((run) => run(performance.now()))
    frame()
    const menu = drawn.at(-1)
    await session.prepare('new-game')
    session.drop()
    frame()
    expect(drawn.at(-1)).toEqual(menu)
  } finally {
    Object.assign(globalThis, { requestAnimationFrame: real, document: realDocument, navigator: realNavigator })
  }
})

// Step 10, criterion 5 and 6: a damaged newest save with an earlier one still counts for Continue, but is never
// handed over by the menu's ready pick; a damaged slot can be saved over, a newer one cannot.
const halve = (store: ReturnType<typeof memory>, slot: string): void => {
  const text = store.data.get(`automata:game:save:${slot}`) ?? ''
  store.data.set(`automata:game:save:${slot}`, text.slice(0, Math.floor(text.length / 2)))
}

test('hasSave and newestSave count a damaged save with an earlier one, and not one with nothing earlier', async () => {
  const store = memory()
  const first = make(store)
  first.session.newGame()
  first.session.advance()
  first.session.saveInto('1')
  first.session.advance()
  first.session.saveInto('1')
  halve(store, '1')
  const after = make(store)
  expect(after.session.hasSave.get()).toBe(true)
  expect(after.session.newestSave()).toBe('1')
  store.data.delete('automata:game:save:1:before')
  const none = make(store)
  expect(none.session.hasSave.get()).toBe(false)
  expect(none.session.newestSave()).toBeUndefined()
})

test('saveInto writes over a damaged slot, and never over a newer one', () => {
  const { session, store } = make()
  store.data.set('automata:game:save:2', '{"format": 1, "sta')
  session.newGame()
  session.advance()
  expect(session.saveInto('2')).toBe(true)
  expect(store.data.get('automata:game:save:2')).toContain('"tick"')
  // The damaged text was never moved into the earlier key.
  expect(store.data.has('automata:game:save:2:before')).toBe(false)
})

test('the menu’s ready pick never hands over a damaged newest save', async () => {
  const store = memory()
  const first = make(store, () => picture, { game: drifter })
  first.session.newGame()
  for (let n = 0; n < 10; n += 1) first.session.advance()
  first.session.saveInto('2')
  for (let n = 0; n < 10; n += 1) first.session.advance()
  first.session.saveInto('2')
  halve(store, '2')
  const readied = make(store, () => picture, { game: drifter })
  const before = readied.session.state()
  await readied.session.prepare('continue')
  expect(readied.session.state()).toBe(before)
  expect((await readied.session.load('2')).ok).toBe(false)
})

test('a manual save and Autosave each capture the current seat at write time', () => {
  let pad = 2
  const { session, saves } = make(memory(), undefined, { seats: () => [{ pad }] })
  session.newGame()
  expect(session.saveInto('1')).toBe(true)
  pad = 3
  expect(session.save()).toBe(true)
  expect(saves.aboutOf('1').seats).toEqual([{ pad: 2 }])
  expect(saves.aboutOf('auto').seats).toEqual([{ pad: 3 }])
})

const startRoom = () => ({
  life: createLife(3, { level: 'yard', position2D: { x: 1, y: 1 } }),
  levels: createLevels('yard'),
  here: { x: 20, y: 30 },
})
type Room = ReturnType<typeof startRoom>

test('A13: Use saves the lamp immediately, a door saves at completion and a dead player cannot autosave', () => {
  const { session, saved, saves } = sessionFor<Room>({
    canAutosave,
    init: startRoom,
    update(state, _inputs, simulation) {
      const { life, levels, here } = state.game
      if (state.tick === 0) reachCheckpoint(simulation, life, levels, here)
      if (state.tick === 1) useDoor(state, levels, { to: 'hall', arrive: 'west' })
      updateLevels(simulation, state, levels)
      if (state.tick === 44) {
        reachCheckpoint(simulation, life, levels, here)
        kill(simulation, state, life)
      }
      return state
    },
  })
  session.newGame()
  session.advance()
  expect(saved).toEqual(['auto'])
  expect(JSON.parse(saves.exportSlot('auto')).state.game.life.respawn).toEqual({
    level: 'yard',
    position2D: { x: 20, y: 30 },
  })
  for (let n = 1; n < 43; n++) {
    session.advance()
    // The page can be hidden on any frame of the fade.
    expect(session.save()).toBe(false)
  }
  expect(saved).toEqual(['auto'])
  session.advance()
  expect(saved).toEqual(['auto', 'auto'])
  expect(JSON.parse(saves.exportSlot('auto')).state.game.levels).toMatchObject({ now: 'hall', change: null })
  session.advance()
  expect(session.save()).toBe(false)
  expect(saved).toEqual(['auto', 'auto'])
})

const losingGame: Game<Room> = {
  canAutosave,
  init: startRoom,
  update(state, _inputs, simulation) {
    if (state.tick === 0) reachCheckpoint(simulation, state.game.life, state.game.levels, state.game.here)
    else {
      state.world.spawn(position2D(state.game.here))
      kill(simulation, state, state.game.life)
      lose(simulation)
    }
    return state
  },
  retry(restored, lost) {
    expect(lost.world.query(position2D)).toHaveLength(1)
    expect(restored.world.query(position2D)).toHaveLength(0)
    keepDeaths(restored.game.life, lost.game.life)
    return restored
  },
}

test('A15: Retry preserves the lost count, rewrites auto and starts a replayable round there', () => {
  const { session, saves, saved } = sessionFor(losingGame, memory(), { keepsRounds: true })
  session.newGame()
  session.advance()
  for (const deaths of [1, 2]) {
    session.advance()
    expect(session.state().outcome).toBe('lose')
    session.retry()
    expect(session.state().tick).toBe(1)
    expect(session.state().game.life.deaths).toBe(deaths)
    expect(JSON.parse(saves.exportSlot('auto')).state.game.life.deaths).toBe(deaths)
  }
  expect(saved).toEqual(['auto', 'auto', 'auto'])
  session.advance()
  const replay = session.replay()
  expect(replay?.first).toBe(1)
  saves.remove('auto')
  replay?.seek(2)
  expect(session.state().game.life.deaths).toBe(3)
  replay?.close()
})

test('A15: Retry falls back to the loaded slot, then uses its own Autosave and forgets it on New game', async () => {
  const { session, saves, own } = sessionFor(losingGame)
  session.newGame()
  session.advance()
  session.state().game.here.x = 55
  session.saveInto('1')
  expect((await session.load('1')).ok).toBe(true)
  session.advance()
  session.retry()
  expect(session.state().game.here.x).toBe(55)
  expect(JSON.parse(saves.exportSlot('1')).state.game.life.deaths).toBe(0)
  saves.remove('1')
  session.advance()
  session.retry()
  expect(session.state().game.life.deaths).toBe(2)
  session.newGame()
  lose(testSimulation(own))
  session.retry()
  expect(session.state().tick).toBe(0)
  expect(session.state().game.life.deaths).toBe(0)
})

test('A15: an unreadable checkpoint starts over and a failed autosave never adopts an older run', () => {
  let full = false
  const { session, saves } = sessionFor(
    losingGame,
    memory(() => full),
  )
  session.newGame()
  session.advance()
  full = true
  session.newGame()
  session.advance()
  session.advance()
  session.retry()
  expect(session.state().tick).toBe(0)
  full = false
  session.advance()
  saves.remove('auto')
  session.advance()
  session.retry()
  expect(session.state().tick).toBe(0)
})

test('Retry without a hook restores the checkpoint, and a returned copy retains the live world and store', () => {
  for (const gameToPlay of [
    { init: losingGame.init, update: losingGame.update },
    {
      ...losingGame,
      retry(restored, lost) {
        return { ...restored, game: { ...restored.game, here: { x: lost.game.life.deaths, y: 42 } } }
      },
    },
  ] satisfies Game<Room>[]) {
    const { session, saves } = sessionFor(gameToPlay)
    session.newGame()
    session.advance()
    session.advance()
    session.retry()
    const state = session.state()
    expect(state.world.query(position2D)).toHaveLength(0)
    expect(state.game.here).toEqual('retry' in gameToPlay ? { x: 1, y: 42 } : { x: 20, y: 30 })
    expect(JSON.parse(saves.exportSlot('auto')).state.game).toEqual(state.game)
  }
})

test('New Game+ saves before the first tick and advances the finished cycle after reload', async () => {
  const store = memory()
  const plusGame: Game<Plain> = {
    ...game,
    init: ({ plus }) => ({ score: Number(plus?.kept ?? 0) }),
    plus: (state) => state.game.score,
    canAutosave: () => false,
  }
  const { session, saves } = sessionFor(plusGame, store)
  session.newGame()
  expect(session.canStart('new-game-plus', 'menu')).toBe(false)
  next = 'win'
  session.advance()
  expect(saves.aboutOf('auto').finished).toBe(true)
  expect(sessionFor(game, store).session.canPlus()).toBe(false)
  const finished = JSON.parse(saves.exportSlot('auto'))
  saves.importInto('1', JSON.stringify({ ...finished, savedAt: finished.savedAt + 1, finished: undefined }))
  expect(session.canPlus()).toBe(false)
  saves.remove('1')
  expect(session.canStart('new-game-plus', 'menu')).toBe(true)
  expect(await session.startNext('new-game-plus')).toBe(true)
  expect(session.state().game.score).toBe(1)
  expect(saves.aboutOf('auto')).toEqual({ plus: { cycle: 1, kept: 1 }, played: 0 })
  expect(session.canPlus()).toBe(false)
  session.advance()
  const reload = async (prepare: boolean) => {
    const copy = memory()
    for (const [key, value] of store.data) copy.set(key, value)
    const page = sessionFor(plusGame, copy)
    if (prepare) await page.session.prepare('continue')
    expect(await page.session.startNext('new-game-plus')).toBe(true)
    expect(page.saves.aboutOf('auto')).toEqual({ plus: { cycle: 2, kept: 2 }, played: 0 })
    expect(page.session.state().tick).toBe(0)
    page.session.newGame()
    expect(page.session.state().game.score).toBe(0)
  }
  await reload(false)
  await reload(true)
})

test('only the last episode finishes a run and New Game+ starts back at the first', async () => {
  const { session, saves } = sessionFor({ ...game, plus: () => 7, carry: () => 5 }, memory(), {
    episodes: { file: episodesFile as never, edition: episodesFile.editions[0] as never },
  })
  session.newGame()
  next = 'win'
  session.advance()
  expect(saves.list()).toEqual([])
  expect(await session.startNext('next-episode')).toBe(true)
  session.advance()
  expect(saves.aboutOf('auto')).toMatchObject({ episode: 'two', carried: 5, finished: true })
  expect(await session.startNext('new-game-plus')).toBe(true)
  expect(saves.aboutOf('auto')).toEqual({ episode: 'one', plus: { cycle: 1, kept: 7 }, played: 0 })
  session.advance()
  await session.startNext('next-episode')
  expect(saves.aboutOf('auto')).toMatchObject({ episode: 'two', carried: 5, plus: { cycle: 1, kept: 7 } })
})

test('a locked later episode still prevents a finished Autosave', () => {
  const file = {
    ...episodesFile,
    episodes: [episodesFile.episodes[0], { id: 'two', name: 'Two', status: 'coming-soon' }],
  }
  const { session, saves } = sessionFor({ ...game, plus: () => 1 }, memory(), {
    episodes: { file: file as never, edition: file.editions[0] as never },
  })
  session.newGame()
  next = 'win'
  session.advance()
  expect(session.canStart('next-episode', 'next-episode')).toBe(false)
  expect(session.canStart('next-episode', 'menu')).toBe(true)
  expect(saves.list()).toEqual([])
})

test('the earlier playable row keeps the finished New Game+ cycle after a damaged Autosave', async () => {
  const { session, store, saves } = sessionFor({ ...game, plus: () => 5 })
  session.newGame()
  next = 'win'
  session.advance()
  await session.startNext('new-game-plus')
  session.advance()
  await session.startNext('new-game-plus')
  halve(store, 'auto')
  expect(saves.playable()[0]).toMatchObject({ slot: 'auto', earlier: true, plus: 1, finished: true })
})

test('menus, pause and replay hold still, saves show the newest tick, and hitstop ends on the first moving tick', () => {
  let frame: FrameRequestCallback
  const original = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    document: globalThis.document,
    navigator: globalThis.navigator,
  }
  Object.assign(globalThis, {
    requestAnimationFrame(callback: FrameRequestCallback) {
      frame = callback
      return 1
    },
    document: { querySelector: () => null },
    navigator: {},
  })
  try {
    let playing = false
    let replaying = false
    const { session, progress } = make()
    session.start({
      playing: () => playing,
      replaying: () => replaying,
      replay: session.advance,
      speed: () => 1,
      ended() {},
      drawn() {},
      failed,
    })
    const draw = (time: number) => {
      frame(time)
      return progress.at(-1)!
    }
    expect(draw(0)).toBe(1)
    expect(draw(90)).toBe(1)
    playing = true
    const moving = draw(115)
    expect(moving).toBeCloseTo(0.5)
    playing = false
    expect(draw(120)).toBe(moving)
    expect(draw(200)).toBe(moving)
    session.saveInto('1')
    expect(progress.at(-1)).toBe(1)
    expect(draw(205)).toBe(moving)
    replaying = true
    const replay = draw(225)
    expect(replay).toBeCloseTo(0.7)
    replaying = false
    expect(draw(235)).toBe(replay)
    expect(draw(250)).toBe(replay)
    playing = true
    session.state().pace = { frozenTicks: 0, frozenUntil: 4 }
    expect(draw(260)).toBe(1)
    expect(draw(280)).toBe(1)
    expect(session.state().tick).toBe(4)
    expect(draw(285)).toBe(1)
    expect(draw(295)).toBeCloseTo(0.4)
    session.state().outcome = 'win'
    expect(draw(300)).toBe(1)
    expect(draw(400)).toBe(1)
    expect(session.state().tick).toBe(5)
  } finally {
    Object.assign(globalThis, original)
  }
})

test('a portal freezes play time and recording at the tick boundary until activation', async () => {
  const disk = Promise.withResolvers<void>()
  let active = 'old'
  const { session } = sessionFor(
    {
      init: () => ({ steps: 0 }),
      update(state, _inputs, simulation) {
        if (++state.game.steps === 2) requestLoad(simulation, 'yard')
        return state
      },
    },
    memory(),
    {
      keepsRounds: true,
      prepareLoad: async (id) => {
        await disk.promise
        return {
          activate: () => {
            active = id
          },
          release() {},
        }
      },
    },
  )
  session.newGame()
  for (let index = 0; index < 20; index++) session.advance()
  expect(active).toBe('old')
  expect(session.state().tick).toBe(2)
  expect(session.played()).toBe(2)
  disk.resolve()
  await Promise.resolve()
  await Promise.resolve()
  session.advance()
  expect(active).toBe('yard')
  expect(session.state().tick).toBe(3)
  expect(session.played()).toBe(3)
})

test('manual saves announce success only after durability and report failure without a saving sign', async () => {
  const results: boolean[] = []
  let pending = Promise.withResolvers<void>()
  const { session, saved } = sessionFor(game, memory(), {
    flush: () => pending.promise,
    saved: (ok) => results.push(ok),
  })
  session.advance()
  expect(session.saveInto('1')).toBe(true)
  expect(results).toEqual([])
  expect(saved).toEqual([])
  pending.resolve()
  await pending.promise
  expect(results).toEqual([true])
  expect(saved).toEqual(['1'])
  pending = Promise.withResolvers<void>()
  expect(session.saveInto('2')).toBe(true)
  pending.reject(Error('disk full'))
  await pending.promise.catch(() => {})
  expect(results).toEqual([true, false])
  expect(saved).toEqual(['1'])
  expect(session.cannotKeep.get()).toBe(true)
})

for (const ok of [true, false]) {
  test(`a later autosave preserves the pending manual save ${ok ? 'confirmation' : 'error'}`, async () => {
    const manual = Promise.withResolvers<void>()
    const results: boolean[] = []
    let pending = manual.promise
    const { session, saved } = sessionFor(game, memory(), {
      flush: () => pending,
      saved: (success) => results.push(success),
    })
    session.saveInto('1')
    pending = Promise.resolve()
    session.save()
    await pending
    expect(saved).toEqual(['auto'])
    expect(results).toEqual([])
    if (ok) manual.resolve()
    else manual.reject(Error('disk full'))
    await manual.promise.catch(() => {})
    expect(results).toEqual([ok])
    expect(saved).toEqual(ok ? ['auto', '1'] : ['auto'])
    expect(session.cannotKeep.get()).toBe(false)
    expect(session.playSaved.get()).toBe(true)
  })
}
