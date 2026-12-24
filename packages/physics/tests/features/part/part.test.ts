import { expect, test } from 'bun:test'
import { hashState, newState, restoreState, serialize } from '@automataframework/core'
import { bodyPosition3D, loadPhysics3D, physicsStats3D } from '../../../src/index.ts'
import { fallingBox, point, start } from '../../lib/physics.ts'

test('one engine isolates games through restart, reset and repeated cleanup', async () => {
  const engine = await loadPhysics3D()
  const first = fallingBox(engine)
  const second = fallingBox(engine)
  const worlds = () => physicsStats3D(engine).worlds
  try {
    expect(worlds()).toBe(2)
    const before = hashState(second.state)
    first.advance(10)
    expect(hashState(second.state)).toBe(before)
    expect(bodyPosition3D(second.own, 'box')).toEqual(point(3))
    expect(bodyPosition3D(first.own, 'box').y).toBeLessThan(3)
    first.own.destroy()
    first.own.destroy()
    expect(worlds()).toBe(1)

    const restarted = newState(second.game, start, second.own)
    expect(worlds()).toBe(1)
    const state = serialize(restarted)
    expect(bodyPosition3D(second.own, 'box')).toEqual(point(3))
    // A save from before the game had physics brings back a world with nothing in it.
    restoreState({ ...state, physics: null }, second.own)
    expect(worlds()).toBe(1)
    expect(() => bodyPosition3D(second.own, 'box')).toThrow('Add body')
    expect(() => restoreState({ ...state, physics: { format: 2 } }, second.own)).toThrow(
      'This is not a save this game can read.',
    )
    expect(worlds()).toBe(0)
    restoreState(state, second.own)
    expect(bodyPosition3D(second.own, 'box')).toEqual(point(3))
  } finally {
    first.own.destroy()
    second.own.destroy()
  }
  expect(worlds()).toBe(0)
  expect(() => bodyPosition3D(first.own, 'box')).toThrow('physicsModule3D')
})
