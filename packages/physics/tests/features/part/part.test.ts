import { expect, test } from 'bun:test'
import { hashState, newState, release, restoreState, serialize } from '@automataframework/core'
import { bodyPosition3D, loadPhysics3D, physicsStats3D, startPhysics3D } from '../../../src/index.ts'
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
    expect(second.run(() => bodyPosition3D('box'))).toEqual(point(3))
    expect(first.run(() => bodyPosition3D('box')).y).toBeLessThan(3)
    release(first.own)
    release(first.own)
    expect(worlds()).toBe(1)
    second.run(() => {
      startPhysics3D(engine)
      expect(worlds()).toBe(1)
      expect(() => bodyPosition3D('box')).toThrow('Add body')
      const restarted = newState(second.game, start)
      expect(worlds()).toBe(1)
      const state = serialize(restarted)
      restoreState({ ...state, physics: null })
      expect(bodyPosition3D('box')).toEqual(point(3))
      expect(() => restoreState({ ...state, physics: { format: 2 } })).toThrow('This is not a save this game can read.')
    })
  } finally {
    release(first.own)
    release(second.own)
  }
  expect(worlds()).toBe(0)
  expect(() => first.run(() => bodyPosition3D('box'))).toThrow('startPhysics3D')
})
