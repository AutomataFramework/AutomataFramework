import { expect, test } from 'bun:test'
import { newState, step, flagOf } from '@automataframework/core'
import { bodyPosition3D, placeBody3D } from '@automataframework/physics'
import { setPortal3D } from '@automataframework/worlds/play'
import { patrol, visible, watchman } from '../../../src/features/watchman/patrol.ts'
import { harbour } from '../../../src/features/world/harbour.ts'
import { yard, start } from '../lanterns/run.ts'

test('G3D-17 the patrol repeats, taking the longer way when the gate closes', () =>
  yard((game) => {
    function circuit(close: boolean) {
      const state = newState(game, start).game
      setPortal3D(state.blockers, 'gate', false)
      const points = [{ ...state.watchman.position3D }]
      for (let tick = 0; tick < 800; tick++) {
        if (close && tick === 100) setPortal3D(state.blockers, 'gate', true)
        patrol(state, tick)
        const position = state.watchman.position3D
        points.push({ ...position })
        if (position.x === points[0]!.x && position.z === points[0]!.z) break
      }
      expect(points.at(-1)).toEqual(points[0])
      expect(Math.min(...points.map(({ x, z }) => Math.hypot(x - 3, z + 24)))).toBeLessThan(0.026)
      return points
    }
    const closed = circuit(true)
    expect(closed).toEqual(circuit(true))
    expect(closed.length).toBeGreaterThan(circuit(false).length)
    expect(closed).toContainEqual({ x: 3, y: 1, z: -21 })
  }))
test('G3D-18 sight respects cover, angle, range and arch shade', () =>
  yard((game) => {
    newState(game, start)
    const world = harbour()
    const guard = watchman()
    guard.position3D = { x: 0, y: 1, z: -18 }
    guard.facing3D = { x: 0, y: 0, z: 1 }
    const sees = (z: number, x = 0) => visible(world, guard, { x, y: 1, z })
    expect(sees(-16)).toBe(true)
    expect(sees(-19)).toBe(false)
    expect(sees(-9)).toBe(false)
    expect(sees(-14)).toBe(false)
    guard.position3D.z = -15.6
    expect(sees(-14)).toBe(true)
    guard.position3D = { x: -2, y: 1, z: -21 }
    expect(sees(-17, -2)).toBe(false)
    expect(sees(-20, -2)).toBe(true)
  }))
test('G3D-18 being seen preserves light and returns the keeper to refuge', () =>
  yard((game) => {
    const state = newState(game, start)
    for (let tick = 0; tick < 300; tick++) step(game, state, [{ down: ['act'], sticks: { move: [0, -1] } }])
    const { watchman: guard, play, memory } = state.game
    expect(play.checkpoint).toBe('refuge')
    placeBody3D('keeper', { ...guard.position3D, x: 2.8 })
    step(game, state, [{ down: [], sticks: {} }])
    expect(flagOf(memory, 'brain.brains.sees')).toBe(true)
    expect(bodyPosition3D('keeper').z).toBeCloseTo(-14)
    for (const id of ['quay', 'hall', 'yard']) expect(flagOf(memory, 'goal.' + id + '.done')).toBe(true)
  }))
