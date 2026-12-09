import { afterEach, beforeEach, expect, test } from 'bun:test'
import {
  type Game,
  type KeyValue,
  buzz,
  checkpoint,
  createContext,
  createFeed,
  createSaves,
  cue,
  hashState,
  playMusic,
  playSound,
  popup,
  release,
  slowMotion,
  takeBuzzes,
  takePopups,
  takeSounds,
  win,
} from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { createEvents } from '../../../src/features/bus/bus.ts'
import { createSession } from '../../../src/features/play/session.ts'

// Step 5: the play session counts play time (criterion 1), takes a picture with each save (2), saves the Autosave at a
// checkpoint and never on pause (13b, D6, D7), saves by hand into Save 1 to 3 (13), deletes (13a) and keeps whether
// play is saved (13b).

Object.assign(globalThis, { window: { addEventListener() {} } })

type Plain = { score: number }
/** What the next step does: nothing, call `checkpoint()` (twice), or call it and win on the same step. */
let next: 'none' | 'checkpoint' | 'win' = 'none'
const game: Game<Plain> = {
  init: () => ({ score: 0 }),
  update(state) {
    if (next !== 'none') {
      state.store.setKey('score', state.game.score + 1)
      checkpoint()
      checkpoint()
    }
    if (next === 'win') win(state)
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
  more: { game?: Game<Plain>; keepsRounds?: boolean } = {},
) {
  const events = createEvents()
  const saved: string[] = []
  events.on('saved', ({ slot }) => saved.push(slot))
  const drawn: number[] = []
  const saves = createSaves(store, 'game', () => Date.now())
  const own = createContext()
  made.push(own)
  const session = createSession({
    game: more.game ?? game,
    keepsRounds: more.keepsRounds === true,
    own,
    stage: {
      canvas: { addEventListener() {} } as unknown as HTMLCanvasElement,
      pointAt: () => [0, 0],
      timeUpdate() {},
      draw: () => void drawn.push(1),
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
  return { session, saves, store, saved, drawn, own }
}

// Each session has its own world, and a test run may hold only so many worlds: each test lets go of its own.
const made: ReturnType<typeof createContext>[] = []
beforeEach(() => void (next = 'none'))
afterEach(() => {
  for (const own of made.splice(0)) release(own)
})

test('play time: a new game starts at 0, each step counts one, a retry keeps counting, a load takes the save', () => {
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
  expect(session.load('1').ok).toBe(true)
  expect(session.played()).toBe(3)
  session.newGame()
  expect(session.played()).toBe(0)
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

test('whether play is saved: a new game is, a step is not, a checkpoint or a save by hand is again, so is a load', () => {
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
  expect(session.load('1').ok).toBe(true)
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
  update(state) {
    state.store.setKey('score', state.game.score + 1)
    playSound('point')
    playMusic('music')
    cue('step')
    buzz(10)
    popup('hello')
    if (state.game.score === 10 || state.game.score === 20) checkpoint()
    if (state.game.score === 30) slowMotion(0.5)
    if (state.game.score === 50) win(state)
    return state
  },
}
const round = (more: { keepsRounds?: boolean } = {}) => make(memory(), () => picture, { game: counter, ...more })
const playTo = (session: ReturnType<typeof round>['session']): void => {
  while (session.state().outcome === null) session.advance()
}

test('no watch-replay button: no round is begun, nothing is noted and no Memento is made', () => {
  const real = globalThis.structuredClone
  let mementos = 0
  // A spy on every copy made: a Memento is the only copy of a whole state with its tick.
  globalThis.structuredClone = ((value: unknown, options?: StructuredSerializeOptions) => {
    if (typeof value === 'object' && value !== null && 'state' in value && 'tick' in value) mementos += 1
    return real(value, options)
  }) as typeof structuredClone
  try {
    const without = round()
    without.session.newGame()
    playTo(without.session)
    expect(mementos).toBe(0)
    expect(without.session.hasReplay.get()).toBe(false)
    expect(without.session.replay()).toBeUndefined()
    const kept = round({ keepsRounds: true })
    kept.session.newGame()
    playTo(kept.session)
    expect(mementos).toBeGreaterThan(0)
  } finally {
    globalThis.structuredClone = real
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

test('a round begun by a load replays from the load', () => {
  const { session } = round({ keepsRounds: true })
  session.newGame()
  for (let n = 0; n < 12; n += 1) session.advance()
  expect(session.saveInto('1')).toBe(true)
  session.newGame()
  expect(session.load('1').ok).toBe(true)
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
    update(state) {
      draw += 1
      state.store.setKey('score', state.game.score + draw)
      if (state.tick >= 20) win(state)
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
  for (const drain of [takeSounds, takeCues, takeBuzzes, takePopups]) drain(own)
  const before = JSON.stringify(saves.list())
  const port = session.replay()
  if (!port) throw new Error('no round kept')
  port.seek(port.first)
  saved.length = 0
  port.step()
  port.step()
  port.drain(true)
  expect(takeSounds(own)).toEqual([
    { id: 'point', options: {} },
    { id: 'point', options: {} },
  ])
  expect(takeCues(own)).toHaveLength(2)
  expect(takeBuzzes(own)).toEqual([])
  expect(takePopups(own)).toEqual([])
  for (let n = 0; n < 15; n += 1) port.step()
  port.drain(false)
  for (const drain of [takeSounds, takeCues, takeBuzzes, takePopups]) expect(drain(own)).toEqual([])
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
