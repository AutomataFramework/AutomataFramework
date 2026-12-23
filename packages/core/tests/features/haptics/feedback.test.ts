import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  createSimulationHost,
  death,
  fade,
  feedback,
  hitFlash,
  recordPlay,
  replayPlay,
  rumble,
  shake,
  signpost,
  takeFeedback,
} from '../../../src/index.ts'

const game: Game<{}> = {
  init: () => ({}),
  update(state, _inputs, simulation) {
    shake(simulation, 0.5)
    hitFlash(simulation, 2)
    rumble(simulation, 1)
    fade(simulation, state.tick, 18, 6, 18)
    signpost(simulation, 'welcome', state.tick)
    death(simulation, state.tick)
    return state
  },
}

test('A1: a step hands over feedback once and replays to the same hash without it', () => {
  using recordingHost = createSimulationHost()

  const recording = recordPlay(game, { players: 1, seed: 5 }, undefined, recordingHost)
  recording.push([{ down: [], sticks: {} }])
  const play = recording.finish()
  const items = [
    { type: 'shake', strength: 0.5 },
    { type: 'flash', strength: 1 },
    { type: 'rumble', strength: 1, milliseconds: 200 },
    { type: 'fade', at: 0, out: 18, hold: 6, in: 18 },
    { type: 'sign', words: 'welcome', at: 0, ticks: 180 },
    { type: 'death', at: 0, ticks: 150 },
  ] as const
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([...items])
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([])
  expect(replayPlay({ ...game, update: (state) => state }, play, recordingHost).same).toBe(true)
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([])
  expect(replayPlay(game, play, recordingHost).same).toBe(true)
  expect(takeFeedback(testSimulation(recordingHost))).toEqual([...items])
})

test('feedback keeps the newest 64 per context, bounds rumble and ignores zero strength', () => {
  const queueSimulation = testSimulation()

  const own = createSimulationHost()
  for (let tick = 0; tick < 65; tick++) signpost(testSimulation(own), 'hold', tick)
  shake(testSimulation(own), 0)
  hitFlash(testSimulation(own), -1)
  rumble(testSimulation(own), 0)
  const item = { type: 'rumble', strength: 2, milliseconds: 1200 } as const
  feedback(queueSimulation, item)
  rumble(queueSimulation, 0.5, 0)
  expect(takeFeedback(queueSimulation)).toEqual([
    { type: 'rumble', strength: 1, milliseconds: 1000 },
    { type: 'rumble', strength: 0.5, milliseconds: 1 },
  ])
  expect(item.strength).toBe(2)
  expect(takeFeedback(testSimulation(own))).toEqual(
    Array.from({ length: 64 }, (_, index) => ({ type: 'sign' as const, words: 'hold', at: index + 1, ticks: 180 })),
  )
})
