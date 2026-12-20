import { expect, test } from 'bun:test'
import { createContext, faceFrom, hashState, newState, provide, takeFacing } from '../../../src/index.ts'

test('CAM-53 facing persists per context outside the hashed game state', () => {
  const own = createContext()
  const state = provide(own, () =>
    newState({ init: () => 0, update: (value) => value, draw() {} }, { players: 1, seed: 1 }),
  )
  const before = hashState(state)
  const facing = { position2D: { x: 1, y: -2 }, degrees: 30 }
  faceFrom({ ...facing, degrees: 10 }, own)
  provide(own, () => faceFrom(facing))
  expect(takeFacing(createContext())).toBeUndefined()
  expect(takeFacing(own)).toEqual(facing)
  expect(provide(own, () => takeFacing())).toEqual(facing)
  expect(state).not.toHaveProperty('facing')
  expect(hashState(state)).toBe(before)
})
