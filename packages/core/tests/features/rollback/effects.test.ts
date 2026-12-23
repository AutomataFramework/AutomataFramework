import { expect, test } from 'bun:test'
import {
  type Simulation,
  type Game,
  type PlayerInput,
  type RollbackEffects,
  buzz,
  shake,
  takeFeedback,
  checkpoint,
  createRollbackSession,
  defineGame,
  simulationOf,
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
import { takeCues } from '../../../src/requests/cues.ts'

const idle: PlayerInput = { down: [], sticks: {} }
const jump: PlayerInput = { down: ['jump'], sticks: {} }

function request(simulation: Simulation, word: string, player: number) {
  playSound(simulation, word)
  buzz(simulation, 20)
  shake(simulation, player === 0 ? 1 : 0.5)
  popup(simulation, word, { player })
  cue(simulation, word, { side: 'left' })
}

const game: Game<{}> = {
  init: () => ({}),
  update(state, _inputs, simulation) {
    checkpoint(simulation)
    slowMotion(simulation, 0.5)
    request(simulation, 'step', 0)
    if (isDown(simulation, 'jump', 1)) request(simulation, 'jump', 1)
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
      feedback: [{ type: 'shake', strength: 0.5 }],
      popups: [{ word: 'jump', player: 1 }],
      cues: [{ words: 'jump', side: 'left', sound: undefined }],
    })),
  )
  expect(effects.slice(0, 6).every((entry) => entry.feedback.length === 1)).toBe(true)
  const own = session.context
  const simulation = simulationOf(own)
  expect(simulation).toBeDefined()
  expect(takeFeedback(simulation)).toEqual([])
  expect(takeCheckpoint(simulation)).toBe(false)
  expect(takeSlowMotion(simulation)).toBe(1)
  expect([takeSounds(simulation), takeBuzzes(simulation), takePopupDetails(simulation), takeCues(simulation)]).toEqual([
    [],
    [],
    [],
    [],
  ])
  release(own)
})

test('A2: two corrections simulate tick 3 three times and present its single shake once', () => {
  let simulations = 0
  const effects: RollbackEffects[] = []
  const session = createRollbackSession(
    {
      init: () => ({}),
      update(state, _inputs, simulation) {
        if (state.tick === 3) {
          simulations++
          shake(simulation, 1)
        }
        return state
      },
    },
    { players: 2, seed: 7 },
    { place: 0, effects: (entry) => effects.push(entry) },
  )
  for (let tick = 0; tick < 5; tick++) session.advance(() => idle)
  for (const [index, input] of [jump, idle].entries()) {
    session.receive({ type: 'inputs', place: 1, from: 2 + index, list: [input], at: index })
    session.advance()
  }
  expect(simulations).toBe(3)
  expect(effects.map(({ tick, feedback }) => ({ tick, feedback }))).toEqual([
    { tick: 3, feedback: [{ type: 'shake', strength: 1 }] },
  ])
  release(session.context)
})

test('a plan emits two identical sounds once each even across corrections and resynchronization', () => {
  const heard: string[] = []
  const soundGame = defineGame({
    systems: {
      onTick: [
        (simulation) => {
          if (simulation.state.tick !== 3) return
          playSound(simulation, 'step')
          playSound(simulation, 'step')
        },
      ],
    },
  })
  const session = createRollbackSession(
    soundGame,
    { players: 2, seed: 7 },
    {
      place: 0,
      effects: ({ tick, sounds }) => {
        for (const sound of sounds) heard.push(tick + '/' + sound.id)
      },
    },
  )
  const start = session.capture()
  for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
  for (const [index, input] of [jump, idle].entries()) {
    session.receive({ type: 'inputs', place: 1, from: 2 + index, list: [input], at: index })
    session.advance()
  }
  expect(session.rollbacks).toBe(2)
  session.restore(start, [])
  session.catchUp(6)
  expect(session.state.tick).toBe(6)
  expect(heard).toEqual(['3/step', '3/step'])
  release(session.context)
})
