import { beforeEach, expect, test } from 'bun:test'
import {
  type Game,
  type KeyValue,
  checkpoint,
  createContext,
  createFeed,
  createSaves,
  hashState,
  win,
} from '@automataframework/core'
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
function make(store = memory(), shot: () => string | undefined = () => picture) {
  const events = createEvents()
  const saved: string[] = []
  events.on('saved', ({ slot }) => saved.push(slot))
  const drawn: number[] = []
  const saves = createSaves(store, 'game', () => Date.now())
  const session = createSession({
    game,
    own: createContext(),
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
  return { session, saves, store, saved, drawn }
}

beforeEach(() => void (next = 'none'))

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
