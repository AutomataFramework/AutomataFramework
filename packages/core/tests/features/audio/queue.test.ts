import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  createSimulationHost,
  hashState,
  gameTick,
  isDown,
  newState,
  playBackground,
  playMusic,
  playSound,
  random,
  recordPlay,
  replayPlay,
  step,
  stopBackground,
  stopMusic,
} from '../../../src/index.ts'
import { takeSounds } from '../../../src/requests/queue.ts'

test('playSound is silent in Node and only queues, with a limit so a long replay cannot fill memory', () => {
  const simulation = testSimulation()
  takeSounds(simulation)
  playSound(simulation, 'jump')
  playSound(simulation, 'music', { bus: 'music', loop: true, volume: 0.5 })
  expect(takeSounds(simulation)).toEqual([
    { id: 'jump', options: {} },
    { id: 'music', options: { bus: 'music', loop: true, volume: 0.5 } },
  ])
  expect(takeSounds(simulation)).toEqual([])
  for (let i = 0; i < 10_000; i += 1) playSound(simulation, 'jump')
  expect(takeSounds(simulation).length).toBeLessThanOrEqual(256)
})

test('replaying effects preserves the original tick and leaves music alone', () => {
  const simulation = testSimulation()
  const tick = gameTick(simulation)
  playSound(simulation, 'steps')
  playMusic(simulation, 'shore')
  step(simulation, [])
  expect(takeSounds(simulation, true).map((item) => item.tick)).toEqual([tick, tick])
  expect(takeSounds(simulation).map((item) => [item.id, item.tick])).toEqual([['steps', tick]])
})

test('criteria 1 and 4: music and background sound are asked for by name, and stopped, in the same list', () => {
  const simulation = testSimulation()
  takeSounds(simulation)
  playMusic(simulation, 'garden')
  playMusic(simulation, 'cave', { resume: true })
  stopMusic(simulation)
  playBackground(simulation, 'wind')
  playBackground(simulation, 'drips', { resume: true })
  stopBackground(simulation)
  playSound(simulation, 'chime', { bus: 'background', pitch: 0 })
  expect(takeSounds(simulation)).toEqual([
    { track: 'music', id: 'garden', options: {} },
    { track: 'music', id: 'cave', options: { resume: true } },
    { track: 'music', id: undefined, options: {} },
    { track: 'background', id: 'wind', options: {} },
    { track: 'background', id: 'drips', options: { resume: true } },
    { track: 'background', id: undefined, options: {} },
    { id: 'chime', options: { bus: 'background', pitch: 0 } },
  ])
  for (let i = 0; i < 10_000; i += 1) playMusic(simulation, 'garden')
  expect(takeSounds(simulation).length).toBeLessThanOrEqual(256)
})

test('music and background reject invalid fades before queuing a track', () => {
  const simulation = testSimulation()
  for (const play of [playMusic, playBackground]) {
    for (const fadeSeconds of [-1, NaN, Infinity, -Infinity]) {
      expect(() => play(simulation, 'wind', { fadeSeconds })).toThrow(RangeError)
    }
  }
  expect(takeSounds(simulation)).toEqual([])
  playBackground(simulation, 'wind', { fadeSeconds: 0 })
  expect(takeSounds(simulation)).toEqual([{ track: 'background', id: 'wind', options: { fadeSeconds: 0 } }])
})

// Criterion 7: nothing of sound reaches the game's state. A game that asks for 50 sounds a step (with pitch, music and
// background) steps, hashes and replays exactly as one that asks for none.
type Noisy = { x: number }
const quiet: Game<Noisy> = {
  init: () => ({ x: 0 }),
  update(state, _inputs, simulation) {
    if (isDown(simulation, 'right')) state.game.x += 1 + Math.floor(random(simulation) * 3)
    return state
  },
}
const noisy: Game<Noisy> = {
  init: quiet.init,
  update(state, inputs, simulation) {
    for (let n = 0; n < 50; n += 1) playSound(simulation, `sound-${n % 5}`, { pitch: n / 100 })
    playMusic(simulation, state.game.x > 3 ? 'cave' : 'garden', { resume: true })
    playBackground(simulation, 'wind')
    return quiet.update(state, inputs, simulation)
  },
}

test('criterion 7: a game playing 50 sounds a step has the same state hash and replay as one playing none', () => {
  const inputs: Inputs[] = [
    [{ down: ['right'], sticks: {} }],
    [{ down: [], sticks: {} }],
    [{ down: ['right'], sticks: {} }],
    [{ down: ['right'], sticks: {} }],
  ]
  const start = { players: 1, seed: 9 }
  // Each game in its own context: two games stepped in one context would share its store.
  const hashes = (game: Game<Noisy>) => {
    let state = newState(game, start, createSimulationHost())
    return inputs.map((input) => hashState((state = step(game, state, structuredClone(input)))))
  }
  const quietHashes = hashes(quiet)
  expect(hashes(noisy)).toEqual(quietHashes)
  const recorded = recordPlay(noisy, start, undefined, createSimulationHost())
  for (const input of inputs) recorded.push(input)
  const play = recorded.finish()
  expect(play.end.hash).toBe(quietHashes.at(-1) as string)
  const replay = (game: Game<Noisy>) => replayPlay(game, structuredClone(play), createSimulationHost())
  expect(replay(quiet).same).toBe(true)
  expect(replay(noisy).same).toBe(true)
})
