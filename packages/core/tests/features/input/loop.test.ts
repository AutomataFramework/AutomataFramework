import { expect, test } from 'bun:test'
import { type Game, type Inputs, type State, hashState, isDown, newState, step } from '../../../src/index.ts'
import { type LoopEnv, startLoop } from '../../../src/features/input/loop.ts'

function fakeEnv() {
  let callback: ((time: number) => void) | undefined
  let nextId = 1
  const env: LoopEnv = {
    frame: (cb) => {
      callback = cb
      return nextId++
    },
    cancel: () => {
      callback = undefined
    },
  }
  return {
    env,
    frame: (time: number) => {
      const run = callback
      callback = undefined
      run?.(time)
    },
    waiting: () => callback !== undefined,
  }
}

test('sixty steps a second however fast frames come, and one draw a frame', () => {
  const fake = fakeEnv()
  const calls: string[] = []
  startLoop({ step: () => calls.push('s'), draw: () => calls.push('d'), onError: () => {} }, fake.env)
  fake.frame(0)
  for (let t = 8; t <= 1000; t += 8) fake.frame(t)
  expect(calls.filter((c) => c === 's').length).toBeGreaterThanOrEqual(59)
  expect(calls.filter((c) => c === 's').length).toBeLessThanOrEqual(60)
  expect(calls.filter((c) => c === 'd').length).toBe(126)
})

test('after a long wait (a hidden tab) it does not run a burst of missed steps', () => {
  const fake = fakeEnv()
  let steps = 0
  startLoop({ step: () => steps++, draw: () => {}, onError: () => {} }, fake.env)
  fake.frame(0)
  fake.frame(60_000)
  expect(steps).toBeLessThanOrEqual(6)
})

test('pause stops and resume carries on without catching up', () => {
  const fake = fakeEnv()
  let steps = 0
  const loop = startLoop({ step: () => steps++, draw: () => {}, onError: () => {} }, fake.env)
  fake.frame(0)
  fake.frame(17)
  loop.pause()
  expect(fake.waiting()).toBe(false)
  const before = steps
  loop.resume()
  fake.frame(100_000)
  expect(steps).toBe(before)
  fake.frame(100_017)
  expect(steps).toBe(before + 1)
})

test('an error in a step goes to onError, once, and the loop stops', () => {
  const fake = fakeEnv()
  const errors: unknown[] = []
  startLoop(
    {
      step: () => {
        throw new Error('boom')
      },
      draw: () => {},
      onError: (error) => errors.push(error),
    },
    fake.env,
  )
  fake.frame(0)
  fake.frame(17)
  expect(errors).toHaveLength(1)
  expect(fake.waiting()).toBe(false)
})

// Step 8, criterion 1: game speed. Frames of 1/60 s; the step stays 1/60 s of game time.
function stepsAt(speed: number | (() => number), frames = 600, frameMs = 1000 / 60): number {
  const fake = fakeEnv()
  let steps = 0
  const ask = typeof speed === 'function' ? speed : () => speed
  startLoop({ step: () => steps++, draw: () => {}, onError: () => {}, speed: ask }, fake.env)
  fake.frame(0)
  for (let n = 1; n <= frames; n += 1) fake.frame(n * frameMs)
  return steps
}

test('600 frames of 1/60 s give 600 steps at 1, 300 at 0.5, 6 at 0.01 and 6000 at 10', () => {
  for (const [speed, steps] of [
    [1, 600],
    [0.5, 300],
    [0.01, 6],
    [10, 6000],
  ] as const) {
    expect(Math.abs(stepsAt(speed) - steps)).toBeLessThanOrEqual(1)
  }
})

test('a frame 2 s late gives at most 6 steps at 1 and at most 60 at 10', () => {
  expect(stepsAt(1, 1, 2000)).toBeLessThanOrEqual(6)
  expect(stepsAt(10, 1, 2000)).toBeLessThanOrEqual(60)
  expect(stepsAt(10, 1, 2000)).toBeGreaterThanOrEqual(59)
})

test('a speed of 0 is held to 0.01 and 50 to 10', () => {
  expect(Math.abs(stepsAt(0) - 6)).toBeLessThanOrEqual(1)
  expect(Math.abs(stepsAt(50) - 6000)).toBeLessThanOrEqual(1)
})

test('a speed is asked once a frame, and a change counts from the next frame', () => {
  const fake = fakeEnv()
  let steps = 0
  let asked = 0
  let speed = 1
  startLoop(
    {
      step: () => {
        steps += 1
        // Changed in the middle of a frame: this frame's time was already counted at 1.
        speed = 2
      },
      draw: () => {},
      onError: () => {},
      speed: () => {
        asked += 1
        return speed
      },
    },
    fake.env,
  )
  fake.frame(0)
  fake.frame(1000 / 60)
  expect(steps).toBe(1)
  fake.frame((2 * 1000) / 60)
  expect(steps).toBe(3)
  expect(asked).toBe(3)
})

test('with no speed, the loop is as it was: 60 steps a second', () => {
  const fake = fakeEnv()
  let steps = 0
  startLoop({ step: () => steps++, draw: () => {}, onError: () => {} }, fake.env)
  fake.frame(0)
  for (let n = 1; n <= 600; n += 1) fake.frame((n * 1000) / 60)
  expect(Math.abs(steps - 600)).toBeLessThanOrEqual(1)
})

// Step 8, criterion 2: draw is told how far along the next step is, from 0 up to but not 1.
test('frames of 1/120 s hand draw shares of 0.5, 0, 0.5, 0', () => {
  const fake = fakeEnv()
  const shares: number[] = []
  startLoop({ step: () => {}, draw: (share) => shares.push(share), onError: () => {} }, fake.env)
  fake.frame(0)
  for (let n = 1; n <= 8; n += 1) fake.frame((n * 1000) / 120)
  const expected = [0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0]
  expect(shares).toHaveLength(expected.length)
  shares.forEach((share, index) => {
    expect(Math.abs(share - (expected[index] as number))).toBeLessThanOrEqual(0.01)
    expect(share).toBeGreaterThanOrEqual(0)
    expect(share).toBeLessThan(1)
  })
})

test('at half speed, frames of 1/60 s hand draw shares of 0, 0.5, 0, 0.5', () => {
  const fake = fakeEnv()
  const shares: number[] = []
  startLoop({ step: () => {}, draw: (share) => shares.push(share), onError: () => {}, speed: () => 0.5 }, fake.env)
  fake.frame(0)
  for (let n = 1; n <= 3; n += 1) fake.frame((n * 1000) / 60)
  expect(shares.map((share) => Math.round(share * 100) / 100)).toEqual([0, 0.5, 0, 0.5])
})

// Criterion 1: a play is the same at any speed. One fixture of inputs, by tick, through the loop at 0.5, 1 and 2.
type Walker = { x: number; y: number }
const walker: Game<Walker> = {
  init: () => ({ x: 0, y: 0 }),
  update(state: State<Walker>) {
    state.store.setKey('x', state.game.x + (isDown('right') ? 3 : 0) - (isDown('left') ? 1 : 0))
    if (isDown('jump')) state.store.setKey('y', (state.game.y * 7 + state.tick) % 101)
    return state
  },
}
const inputsAt = (tick: number): Inputs => [
  { down: [tick % 7 < 3 ? 'right' : 'left', ...(tick % 11 === 0 ? ['jump'] : [])], sticks: {} },
]

function hashAtTick600(speed: number): string {
  const fake = fakeEnv()
  let state = newState(walker, { players: 1, seed: 4 })
  startLoop(
    {
      step: () => {
        if (state.tick < 600) state = step(walker, state, inputsAt(state.tick))
      },
      draw: () => {},
      onError: () => {},
      speed: () => speed,
    },
    fake.env,
  )
  fake.frame(0)
  for (let n = 1; state.tick < 600; n += 1) fake.frame((n * 1000) / 60)
  return hashState(state)
}

test('one fixture of inputs played through the loop at 0.5, 1 and 2 reads the same hash at tick 600', () => {
  const atOne = hashAtTick600(1)
  expect(hashAtTick600(0.5)).toBe(atOne)
  expect(hashAtTick600(2)).toBe(atOne)
})
