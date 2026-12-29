import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  newState,
  step,
  ticksPerSecond,
  type Vector3D,
  type SimulationHost,
} from '@automataframework/core'
import {
  addBody3D,
  bodyVelocity3D,
  bodyPosition3D,
  moveFloatingCapsule3D,
  resetFloatingCapsule3D,
  placeBody3D,
  setBodyVelocity3D,
  worldQuery3D,
  landingMark,
  capsuleRotation,
  movement3D,
  type FloatingCapsule3D,
  type MovementSettings3D,
} from '../../../src/index.ts'
import { groundGame } from '../../fixtures/capsule-ground/game.ts'
import { start, idle, point, play } from '../../lib/physics.ts'

const rules = movement3D({ format: 1, movement: { dynamics: 'linear' } }).movement
const right = { x: 1, y: 0, z: 0 }
const rest = { x: -3, y: 1.1, z: 0 }
const speed = (own: SimulationHost) => bodyVelocity3D(own, 'player')
const position = (own: SimulationHost) => bodyPosition3D(own, 'player')
type Input = Parameters<typeof moveFloatingCapsule3D>[2]
function run(
  check: (
    advance: (ticks: number, input?: Partial<Input>, settings?: MovementSettings3D) => FloatingCapsule3D,
    own: SimulationHost,
  ) => void,
  origin: Vector3D = rest,
  defaults?: MovementSettings3D,
) {
  const own = createSimulationHost()
  try {
    let input: Input, settings: MovementSettings3D | undefined
    const game = groundGame(origin, undefined, (simulation, capsule) =>
      moveFloatingCapsule3D(simulation, capsule, input, simulation.state.tick, settings),
    )
    let state = newState(game, start, own)
    check((ticks, controls, options) => {
      input = { direction3D: point(0), jumpPressed: false, jumpHeld: false, sprint: false, ...controls }
      settings = options ?? defaults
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
    run(
      (advance, _own) => {
        for (let tick = 1; tick <= 7; tick++)
          expect(advance(1, { direction3D: right }).facing3D.x).toBeCloseTo(Math.sin((tick * 12 * Math.PI) / 180), 6)
        expect(advance(1, { direction3D: right }).facing3D).toEqual(right)
        reverse.push(advance(1, { direction3D: { ...right, x: -1 } }).facing3D.z)
      },
      rest,
      rules,
    )
  expect(reverse[0]).toEqual(reverse[1])
  expect(Math.abs(reverse[0]!)).toBeGreaterThan(0)
})
test('PHY-36 accelerate, stop, sprint and steer in the air', () => {
  run(
    (advance, own) => {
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
    },
    rest,
    rules,
  )
})
test('PHY-36 a push cannot climb a 50 degree slope', () => {
  run(
    (advance, own) => {
      const angle = (25 * Math.PI) / 180
      addBody3D(
        own,
        'steep',
        { type: 'static', shapes: [{ shape: 'box', size3D: { x: 8, y: 1, z: 4 } }] },
        { x: 10, y: -0.5 / Math.cos(2 * angle), z: 0 },
        { x: 0, y: 0, z: Math.sin(angle), w: Math.cos(angle) },
      )
      advance(20)
      const before = position(own).y
      advance(30, { direction3D: right })
      expect(position(own).y).toBeLessThanOrEqual(before + 0.01)
    },
    { x: 10, y: 1.34, z: 0 },
    rules,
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
      advance(rules.jumpBufferTicks - 1 + late)
      placeBody3D(own, 'player', rest)
      setBodyVelocity3D(own, 'player', point(0))
      advance(1, { jumpHeld: true })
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
        { type: 'static', shapes: [{ shape: 'box', size3D: { x: 2, y: 1, z: 3 } }] },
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
        const tilt = (2 * Math.acos(capsuleRotation(capsule).w) * 180) / Math.PI
        expect(tilt).toBeCloseTo(Math.min(limit, 10), 1)
      }
      placeBody3D(own, 'player', { x: 0.15, y: 1.1, z: 0 })
      const edge = advance(1)
      expect(edge.hits).toBe(1)
      expect(capsuleRotation(edge).w).toBeCloseTo(1)
    },
    { x: 0, y: 1.2, z: 12 },
  )
})
test('PHY-40 only airborne capsules mark reachable ground below', () => {
  run((advance, own) => {
    const query = worldQuery3D(own)
    expect(landingMark(own, advance(8), query)).toBeNull()
    expect(landingMark(own, advance(1, jump), query)?.ground).toBe('flat')
    expect(landingMark(own, advance(1, jump, { markReach: 0 }), query)).toBeNull()
  })
})

test('second-order ground starts reach full speed and release brakes to rest', () => {
  run((advance, own) => {
    advance(5)
    const speeds = Array.from({ length: 35 }, () => {
      advance(1, { direction3D: right })
      return speed(own).x
    })
    expect(speeds[2]!).toBeGreaterThan(0)
    expect(Math.max(...speeds)).toBe(5)
    advance(7)
    expect(speed(own).x).toBe(0)
  })
})

test('an airborne reversal overshoots by less than five percent', () => {
  run((advance, own) => {
    setBodyVelocity3D(own, 'player', { ...right, x: -5 })
    let peak = 0
    for (let tick = 0; tick < 90; tick++) {
      expect(advance(1, { direction3D: right }).supported).toBe(false)
      peak = Math.max(peak, speed(own).x)
    }
    expect(peak).toBeGreaterThanOrEqual(5)
    expect(peak).toBeLessThan(5.25)
  }, point(100))
})

test('stick release three ticks beyond a ledge uses air brakes during steering grace', () => {
  run((advance, own) => {
    advance(5)
    const push = { direction3D: right }
    let edge = advance(1, push)
    for (let tick = 0; edge.supported && tick < 80; tick++) edge = advance(1, push)
    expect(edge.supported).toBe(false)
    advance(2, push)
    const before = speed(own).x
    advance(1)
    expect(before - speed(own).x).toBeCloseTo(20 / ticksPerSecond, 5)
  })
})

test('an idle capsule keeps its initial facing and a new facing after a turn settles', () => {
  run((advance) => {
    advance(0).facing3D = right
    expect(advance(8).facing3D).toEqual(right)
    advance(1, { direction3D: { x: 0, y: 0, z: 1 } })
    const settled = advance(80)
    expect(settled.facing3D.z).toBeCloseTo(1, 6)
    settled.facing3D = right
    expect(advance(8).facing3D).toEqual(right)
  })
})

test('a one-tick reverse flick finishes turning after release', () => {
  run((advance) => {
    advance(5)
    advance(1, { direction3D: { x: 0, y: 0, z: -1 } })
    const midway = advance(6).facing3D
    expect(Math.abs(midway.x)).toBeGreaterThan(0.2)
    const turned = advance(70).facing3D
    expect(turned.z).toBeCloseTo(-1, 6)
    expect(advance(5).facing3D).toEqual(turned)
  })
})

test('slope lean holds briefly beyond the last ray and then eases upright', () => {
  run(
    (advance, own) => {
      const tilted = capsuleRotation(advance(45)).w
      expect(tilted).toBeLessThan(0.999)
      placeBody3D(own, 'player', point(20))
      expect(capsuleRotation(advance(12)).w).toBeCloseTo(tilted, 5)
      const easing = capsuleRotation(advance(4)).w
      expect(easing).toBeGreaterThan(tilted)
      expect(easing).toBeLessThan(1)
      expect(capsuleRotation(advance(40)).w).toBeCloseTo(1, 6)
    },
    { x: 0, y: 1.2, z: 12 },
  )
})

test('a short hop ignores the probe until the fourth tick after takeoff', () => {
  run((advance, own) => {
    advance(5)
    const settings = { jumpSpeed: 0.5 }
    expect(advance(1, jump, settings).supported).toBe(false)
    for (let tick = 1; tick < 4; tick++) {
      const capsule = advance(1, {}, settings)
      expect(capsule.hits).toBe(9)
      expect(capsule.supported).toBe(false)
    }
    expect(speed(own).y).toBeLessThan(0)
    expect(advance(1).supported).toBe(true)
  })
})

test('a landing mark finds a floor just above the feet', () => {
  run((advance, own) => {
    const capsule = advance(1)
    placeBody3D(own, 'player', { ...rest, y: 1 })
    expect(landingMark(own, capsule, worldQuery3D(own))?.position3D.y).toBeCloseTo(0, 5)
  }, point(5))
})

test('walking and running down twelve stairs cause no landings, a metre drop lands once on contact', () => {
  for (const sprint of [false, true])
    run(
      (advance, own) => {
        for (let index = 0; index <= 12; index++) {
          addBody3D(
            own,
            'step' + index,
            {
              type: 'static',
              shapes: [{ shape: 'box', ground: 'step' + index, size3D: { x: index === 12 ? 5 : 1, y: 1, z: 3 } }],
            },
            { x: index === 12 ? 14 : index, y: -0.5 - index * 0.2, z: 20 },
          )
        }
        advance(35)
        const touched = new Set<string>()
        for (let tick = 0; tick < 220 && position(own).x < 12.4; tick++) {
          const capsule = advance(1, { direction3D: right, sprint })
          if (capsule.supported && capsule.ground) touched.add(capsule.ground)
          expect(capsule.landed).toBeNull()
        }
        expect(touched.size).toBe(13)
        expect(advance(30).grounded).toBe(true)
        const last = position(own)
        expect(last.y).toBeCloseTo(-1.3, 0)
        placeBody3D(own, 'player', { ...last, y: last.y + 1 })
        let landings = 0
        for (let tick = 0; tick < ticksPerSecond; tick++) {
          const capsule = advance(1)
          if (!capsule.landed) continue
          expect(capsule.steadyFrames).toBe(1)
          expect(capsule.grounded).toBe(false)
          expect(capsule.landed.ground).toBe('step12')
          landings++
        }
        expect(landings).toBe(1)
      },
      { x: 0, y: 1.1, z: 20 },
    )
})

test('resetting a turning capsule clears jump, lean, velocity and landing history', () => {
  const game = play(
    groundGame({ x: 0, y: 1.2, z: 12 }, undefined, (simulation, capsule) => {
      const tick = simulation.state.tick
      if (tick === 24) {
        resetFloatingCapsule3D(simulation, capsule, rest)
        return
      }
      moveFloatingCapsule3D(
        simulation,
        capsule,
        {
          jumpHeld: true,
          jumpPressed: tick === 21,
          sprint: false,
          direction3D: tick < 24 ? right : point(0),
        },
        tick,
      )
    }),
  )
  using own = game.own
  game.advance(24)
  expect(speed(own).y).toBeGreaterThan(0)
  expect(speed(own).x).toBeGreaterThan(0)
  game.advance(1)
  expect(speed(own).x).toBe(0)
  expect(speed(own).y).toBeLessThan(0)
  expect(position(own).x).toBe(rest.x)
  expect(game.state.game).toMatchObject({
    steadyFrames: 0,
    grounded: false,
    supported: false,
    landed: null,
    ignoreSupportUntil: 0,
  })
  expect(capsuleRotation(game.state.game).w).toBeCloseTo(1, 12)
  game.advance(8)
  expect(game.state.game.facing3D.x).toBe(0)
  expect(game.state.game.facing3D.z).toBeCloseTo(1, 12)
  expect(game.state.game.grounded).toBe(true)
  expect(game.state.game.landed).toBeNull()
})
