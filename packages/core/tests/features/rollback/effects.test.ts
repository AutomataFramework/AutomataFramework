import { expect, test } from 'bun:test'
import {
  type Game,
  type PlayerInput,
  type RollbackEffects,
  buzz,
  checkpoint,
  createRollbackSession,
  cue,
  isDown,
  playSound,
  popup,
  release,
  slowMotion,
  takeBuzzes,
  takeCheckpoint,
  takePopupDetails,
  takeSlowMotion,
  takeSounds,
} from '../../../src/index.ts'
import { takeCues } from '../../../src/features/cues/cues.ts'

const idle: PlayerInput = { down: [], sticks: {} }
const jump: PlayerInput = { down: ['jump'], sticks: {} }

function request(word: string, player: number) {
  playSound(word)
  buzz(20)
  popup(word, { player })
  cue(word, { side: 'left' })
}

const game: Game<{}> = {
  init: () => ({}),
  update(state) {
    checkpoint()
    slowMotion(0.5)
    request('step', 0)
    if (isDown('jump', 1)) request('jump', 1)
    return state
  },
}

test('hands out each request once, even when a late effect disappears and comes back', () => {
  const effects: RollbackEffects[] = []
  const session = createRollbackSession(
    game,
    { players: 2, seed: 7 },
    { place: 0, effects: (entry) => effects.push(entry) },
  )
  for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
  expect(effects.map((entry) => entry.tick)).toEqual([0, 1, 2, 3, 4, 5])
  for (const [index, input] of [jump, idle, jump].entries()) {
    session.receive({ type: 'inputs', place: 1, from: 2 + index, list: [input], at: index })
    session.advance()
  }
  expect(session.rollbacks).toBe(3)
  expect(effects.slice(6)).toEqual(
    [2, 3, 4, 5].map((tick) => ({
      tick,
      sounds: [{ id: 'jump', options: {} }],
      buzzes: [20],
      popups: [{ word: 'jump', player: 1 }],
      cues: [{ words: 'jump', side: 'left', sound: undefined }],
    })),
  )
  const own = session.context
  expect(takeCheckpoint(own)).toBe(false)
  expect(takeSlowMotion(own)).toBe(1)
  expect([takeSounds(own), takeBuzzes(own), takePopupDetails(own), takeCues(own)]).toEqual([[], [], [], []])
  release(own)
})
