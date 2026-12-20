import { expect, test } from 'bun:test'
import {
  createRollbackSession,
  hashState,
  newState,
  recordPlay,
  release,
  replayPlay,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'
import { bodyPosition3D, loadPhysics3D, type SavedPhysics3D } from '../../../src/index.ts'
import { fallingBox, fallingGame, idle, point, start } from '../../lib/physics.ts'

const engine = await loadPhysics3D()

const fall = () => {
  const box = fallingBox(engine)
  try {
    const hashes = Array.from({ length: 150 }, () => {
      box.advance(1)
      return hashState(box.state)
    })
    expect(box.run(() => bodyPosition3D('box')).y).toBeCloseTo(0.5, 2)
    return hashes
  } finally {
    release(box.own)
  }
}

test('two falls agree on every tick and settle on the floor', () => {
  expect(fall()).toEqual(fall())
})

test('a JSON save mid-fall restores both ids, gravity and the step, and a recording replays', () => {
  const box = fallingBox(engine)
  try {
    box.advance(25)
    const saved = JSON.parse(JSON.stringify(serialize(box.state)))
    box.advance(125)
    const end = hashState(box.state)
    const position = box.run(() => bodyPosition3D('box'))
    box.run(() => {
      const loaded = restoreState<number>(saved)
      if (!loaded.ok) throw new Error(loaded.missing)
      let state = loaded.state
      expect(bodyPosition3D('floor')).toEqual(point(-0.5))
      expect(Object.keys((serialize(state).physics as SavedPhysics3D).bodies)).toEqual(['floor', 'box'])
      for (let tick = 0; tick < 125; tick++) state = step(box.game, state, [idle, idle])
      expect(bodyPosition3D('box')).toEqual(position)
      expect(hashState(state)).toBe(end)
      const recording = recordPlay(box.game, start)
      for (let tick = 0; tick < 150; tick++) recording.push([idle, idle])
      const play = recording.finish()
      expect(play.end.hash).toBe(end)
      expect(replayPlay(box.game, play).same).toBe(true)
    })
  } finally {
    release(box.own)
  }
})

test('an input eight ticks late changes the fall exactly as an on-time input does', () => {
  const game = fallingGame(engine)
  const session = createRollbackSession(game, start, { place: 0 })
  const jump = { down: ['jump'], sticks: {} }
  try {
    for (let tick = 0; tick < 10; tick++) session.advance(() => idle)
    const predicted = hashState(session.state)
    session.receive({ type: 'inputs', place: 1, from: 2, at: 0, list: [jump, ...Array(7).fill(idle)] })
    session.advance()
    expect(session.rollbacks).toBe(1)
    expect(session.state.tick).toBe(10)
    const corrected = hashState(session.state)
    expect(corrected).not.toBe(predicted)
    const straight = fallingBox(engine)
    try {
      straight.run(() => {
        let state = newState(game, start)
        for (let tick = 0; tick < 10; tick++) state = step(game, state, [idle, tick === 2 ? jump : idle])
        expect(hashState(state)).toBe(corrected)
      })
    } finally {
      release(straight.own)
    }
  } finally {
    release(session.context)
  }
})
