import { expect, test } from 'bun:test'
import {
  type Game,
  createContext,
  death,
  fade,
  feedback,
  hitFlash,
  provide,
  recordPlay,
  replayPlay,
  rumble,
  shake,
  signpost,
  takeFeedback,
} from '../../../src/index.ts'

const game: Game<{}> = {
  init: () => ({}),
  update(state) {
    shake(0.5)
    hitFlash(2)
    rumble(1)
    fade(state.tick, 18, 6, 18)
    signpost('welcome', state.tick)
    death(state.tick)
    return state
  },
}

test('A1: a step hands over feedback once and replays to the same hash without it', () => {
  const recording = recordPlay(game, { players: 1, seed: 5 })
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
  expect(takeFeedback()).toEqual([...items])
  expect(takeFeedback()).toEqual([])
  expect(replayPlay({ ...game, update: (state) => state }, play).same).toBe(true)
  expect(takeFeedback()).toEqual([])
  expect(replayPlay(game, play).same).toBe(true)
  expect(takeFeedback()).toEqual([...items])
})

test('feedback keeps the newest 64 per context, bounds rumble and ignores zero strength', () => {
  const own = createContext()
  provide(own, () => {
    for (let tick = 0; tick < 65; tick++) signpost('hold', tick)
    shake(0)
    hitFlash(-1)
    rumble(0)
  })
  const item = { type: 'rumble', strength: 2, milliseconds: 1200 } as const
  feedback(item)
  rumble(0.5, 0)
  expect(takeFeedback()).toEqual([
    { type: 'rumble', strength: 1, milliseconds: 1000 },
    { type: 'rumble', strength: 0.5, milliseconds: 1 },
  ])
  expect(item.strength).toBe(2)
  expect(takeFeedback(own)).toEqual(
    Array.from({ length: 64 }, (_, index) => ({ type: 'sign' as const, words: 'hold', at: index + 1, ticks: 180 })),
  )
})
