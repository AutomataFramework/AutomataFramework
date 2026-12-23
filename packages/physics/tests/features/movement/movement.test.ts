import { expect, test } from 'bun:test'
import { createSimulationHost, newState, step, ticksPerSecond, type Vector3D } from '@automataframework/core'
import {
  addBody3D,
  bodyVelocity3D,
  bodyPosition3D,
  moveFloatingCapsule3D,
  placeBody3D,
  setBodyVelocity3D,
  worldQuery3D,
  landingMark3D,
  capsuleRotation3D,
  movement3D,
  type FloatingCapsule3D,
  type MovementSettings3D,
} from '../../../src/index.ts'
import { groundGame } from '../../fixtures/capsule-ground/game.ts'
import { start, idle, point } from '../../lib/physics.ts'

const rules = movement3D({}).movement
const right = { x: 1, y: 0, z: 0 }
const rest = { x: -3, y: 1.1, z: 0 }
const speed = (own: import('@automataframework/core').SimulationHost) => bodyVelocity3D(own, 'player')
const position = (own: import('@automataframework/core').SimulationHost) => bodyPosition3D(own, 'player')
type Input = Parameters<typeof moveFloatingCapsule3D>[2]
function run(
  check: (
    advance: (ticks: number, input?: Partial<Input>, settings?: MovementSettings3D) => FloatingCapsule3D,
    own: import('@automataframework/core').SimulationHost,
  ) => void,
  origin: Vector3D = rest,
) {
  const own = createSimulationHost()
  try {
    const game = groundGame(origin)
    let state = newState(game, start, own)
    let input: Input, settings: MovementSettings3D | undefined
    const hover = game.update!
    game.update = (current, inputs, simulation) => {
      hover(current, inputs, simulation)
      moveFloatingCapsule3D(simulation, current.game, input, current.tick, settings)
      return current
    }
    check((ticks, controls, options) => {
      input = { direction3D: point(0), jumpPressed: false, jumpHeld: false, sprint: false, ...controls }
      settings = options
      for (let index = 0; index < ticks; index++) state = step(game, state, [idle, idle])
      return state.game
    }, own)
  } finally {
    own.destroy()
  }
}

test('PHY-35 turning takes the short arc and stops exactly on target', () => {
  const reverse: number[] = []
  for (let repeat = 0; repeat < 2; repeat++)
    run((advance, _own) => {
      for (let tick = 1; tick <= 7; tick++)
        expect(advance(1, { direction3D: right }).facing3D.x).toBeCloseTo(Math.sin((tick * 12 * Math.PI) / 180), 6)
      expect(advance(1, { direction3D: right }).facing3D).toEqual(right)
      reverse.push(advance(1, { direction3D: { ...right, x: -1 } }).facing3D.z)
    })
  expect(reverse[0]).toEqual(reverse[1])
  expect(Math.abs(reverse[0]!)).toBeGreaterThan(0)
})
test('PHY-36 accelerate, stop, sprint and steer in the air', () => {
  run((advance, own) => {
    advance(8)
    const push = { direction3D: right }
    advance(7, push)
    expect(speed(own).x).toBeLessThan(5)
    advance(1, push)
    expect(speed(own).x).toBe(5)
    advance(5)
    expect(speed(own).x).toBeGreaterThan(0)
    advance(1)
    expect(speed(own).x).toBeCloseTo(0, 5)
    advance(12, { ...push, sprint: true })
    expect(speed(own).x).toBe(7.5)
    placeBody3D(own, 'player', point(5))
    setBodyVelocity3D(own, 'player', point(0))
    advance(1, push)
    expect(speed(own).x).toBeCloseTo((rules.acceleration * rules.airSteer) / ticksPerSecond)
  })
})
test('PHY-36 a push cannot climb a 50 degree slope', () => {
  run(
    (advance, own) => {
      const angle = (25 * Math.PI) / 180
      addBody3D(
        own,
        'steep',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 8, y: 1, z: 4 } }] },
        { x: 10, y: -0.5 / Math.cos(2 * angle), z: 0 },
        { x: 0, y: 0, z: Math.sin(angle), w: Math.cos(angle) },
      )
      advance(20)
      const before = position(own).y
      advance(30, { direction3D: right })
      expect(position(own).y).toBeLessThanOrEqual(before + 0.01)
    },
    { x: 10, y: 1.34, z: 0 },
  )
})
const jump = { jumpPressed: true, jumpHeld: true }
test('PHY-37 coyote and buffered presses include the last allowed tick', () => {
  for (const late of [0, 1]) {
    run((advance, own) => {
      advance(8)
      placeBody3D(own, 'player', point(5))
      advance(rules.coyoteTicks - 1 + late)
      advance(1, jump)
      expect(speed(own).y > 5).toBe(!late)
    })
    run((advance, own) => {
      advance(1, jump)
      advance(rules.jumpBufferTicks - 4 + late)
      placeBody3D(own, 'player', rest)
      setBodyVelocity3D(own, 'player', point(0))
      advance(4, { jumpHeld: true })
      expect(speed(own).y > 5).toBe(!late)
    }, point(5))
  }
})
test('PHY-37 only one extra jump is available', () => {
  run((advance, own) => {
    advance(8)
    for (const allowed of [true, true, false]) {
      advance(1, jump, { airJumps: 1 })
      expect(speed(own).y > 6).toBe(allowed)
      advance(10, { jumpHeld: true })
    }
  })
})
test('PHY-38 only a real fall after appearance records a landing for one tick', () => {
  for (const [drop, grace] of [
    [0.1, 0],
    [1, 0],
    [1, 100],
  ] as const)
    run((advance, own) => {
      advance(35)
      placeBody3D(own, 'player', { ...rest, y: rest.y + drop })
      const events = []
      for (let tick = 0; tick < 60; tick++) {
        const event = advance(1, {}, { appearTicks: grace }).landed
        if (event) events.push(event)
      }
      if (drop === 1 && !grace) {
        expect(events).toHaveLength(1)
        expect(events[0]!.drop).toBeCloseTo(1, 2)
        expect(events[0]!.speed).toBeGreaterThan(3)
        expect(events[0]!.ground).toBe('flat')
      } else expect(events).toEqual([])
    })
})
function flight(held: number, options: MovementSettings3D = {}) {
  const heights: number[] = []
  run((advance, own) => {
    advance(8)
    for (let tick = 0; tick < 100; tick++) {
      advance(1, { jumpPressed: tick === 0, jumpHeld: tick < held }, options)
      heights.push(position(own).y - rest.y)
    }
  })
  const peak = Math.max(...heights)
  return { peak, top: heights.filter((height) => height > peak * 0.9).length }
}
test('PHY-39 release cuts rise once and held jumps linger near the top', () => {
  const full = flight(100)
  expect(flight(5).peak).toBeLessThan(full.peak * 0.6)
  const normal = flight(100, { apexGravity: 1 })
  expect(full.top).toBeGreaterThan(normal.top)
  expect(flight(100, { apexGravity: 0 })).toEqual(normal)
  expect(flight(5, { hopCut: 0 })).toEqual(normal)
})
test('PHY-39 a shallow corner yields but deeper corners block the head', () => {
  for (const [clip, nudge] of [
    [0.1, 0.12],
    [0.2, 0.12],
    [0.1, 0],
  ] as const)
    run((advance, own) => {
      addBody3D(
        own,
        'roof',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 2, y: 1, z: 3 } }] },
        { x: rest.x + 1.3 - clip, y: 2.7, z: 0 },
      )
      advance(8)
      advance(1, jump, { cornerNudge: nudge })
      advance(10, { jumpHeld: true }, { cornerNudge: nudge })
      expect(position(own).y > 1.95).toBe(clip < nudge)
    })
})
test('PHY-40 lean follows the ramp, respects its cap and needs two rays', () => {
  run(
    (advance, own) => {
      for (const limit of [20, 6]) {
        const capsule = advance(45, {}, { leanMost: limit })
        const tilt = (2 * Math.acos(capsuleRotation3D(capsule).w) * 180) / Math.PI
        expect(tilt).toBeCloseTo(Math.min(limit, 10), 1)
      }
      placeBody3D(own, 'player', { x: 0.15, y: 1.1, z: 0 })
      const edge = advance(1)
      expect(edge.hits).toBe(1)
      expect(capsuleRotation3D(edge).w).toBeCloseTo(1)
    },
    { x: 0, y: 1.2, z: 12 },
  )
})
test('PHY-40 only airborne capsules mark reachable ground below', () => {
  run((advance, own) => {
    const query = worldQuery3D(own)
    expect(landingMark3D(own, advance(8), query)).toBeNull()
    expect(landingMark3D(own, advance(1, jump), query)?.ground).toBe('flat')
    expect(landingMark3D(own, advance(1, jump, { markReach: 0 }), query)).toBeNull()
  })
})
