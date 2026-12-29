import { expect, test } from 'bun:test'
import { ticksPerSecond, hashState, serialize, restoreState, step } from '@automataframework/core'
import {
  loadPhysics2D,
  bodyPosition2D,
  bodyVelocity2D,
  addBody2D,
  removeBody2D,
  setBodyVelocity2D,
  moveBodyTo2D,
  moveFloatingCapsule2D,
  placeBody2D,
  resetFloatingCapsule2D,
} from '../../../src/2d.ts'
import { course, floor, replayCharacters, type Course } from '../../fixtures/capsule-2d/game.ts'
import { idle, play } from '../../lib/physics.ts'
const engine = await loadPhysics2D()
const right = { direction2D: { x: 1, y: 0 } } as const
const press = { jumpPressed: true, jumpHeld: true } as const

function run(options: Course, rollback: number, end: number) {
  const game = play(course(engine, options))
  using own = game.own
  function frame() {
    const { capsule, result } = game.state.game
    return {
      capsule: structuredClone(capsule),
      result,
      position: bodyPosition2D(own, 'hero'),
      speed: bodyVelocity2D(own, 'hero'),
    }
  }
  const frames = []
  const checkpoints = []
  for (let tick = 0; tick < rollback; tick++) {
    if (tick === Math.floor(rollback / 2))
      checkpoints.push({ tick, saved: JSON.parse(JSON.stringify(serialize(game.state))) })
    game.advance(1)
    frames.push(frame())
  }
  checkpoints.push({ tick: rollback, saved: JSON.parse(JSON.stringify(serialize(game.state))) })
  for (let tick = rollback; tick < end; tick++) {
    game.advance(1)
    frames.push(frame())
  }
  const hash = hashState(game.state)
  for (const { saved, tick: start } of checkpoints) {
    const restored = restoreState<typeof game.state.game>(saved, own)
    if (!restored.ok) throw Error(restored.missing)
    let state = restored.state
    for (let tick = start; tick < end; tick++) state = step(game.game, state, [idle, idle])
    expect(hashState(state)).toBe(hash)
  }
  return frames
}
test('both views replay their recorded inputs', async () => {
  const runs = await replayCharacters()
  for (const result of runs) expect(result.corrected).toBe(result.hash)
  expect(runs.map(({ mode, hash, replayed }) => ({ mode, hash, replayed }))).toEqual([
    { mode: 'sideView', hash: 'd363b0bf28e7468a', replayed: true },
    { mode: 'topDown', hash: 'f6b0cb4c4c134ea2', replayed: true },
  ])
})
test('the last coyote tick is 6 and the next tick misses', () => {
  for (const tick of [6, 7]) {
    const frames = run(
      {
        settings: { movement: { coyoteTicks: 3 } },
        input(simulation, now) {
          if (now === 4) removeBody2D(simulation, 'floor')
          return now === tick ? press : {}
        },
      },
      5,
      9,
    )
    expect(frames[3]!.capsule.jump.lastGround).toBe(3)
    expect(frames[tick]!.speed.y < 0).toBe(tick === 6)
  }
})
test('the jump buffer fires on landing tick 38, cut on 40 and one air jump on 43', () => {
  const frames = run(
    {
      y: -49.6,
      settings: { movement: { jumpBufferTicks: 3, airJumps: 0 } },
      input: (_, tick) => (tick === 36 ? press : { jumpHeld: tick > 36 && tick < 40 }),
    },
    38,
    46,
  )
  expect(frames[37]!.capsule.jump.pressed).toBe(36)
  expect(frames[38]!.speed.y).toBeLessThan(-100)
  expect(frames[40]!.capsule.jump.cut).toBe(true)
  expect(frames[40]!.speed.y).toBeCloseTo(frames[39]!.speed.y / 2 + 156.96 / 60, 3)
  const air = run(
    {
      settings: { movement: { airJumps: 1 } },
      input: (_, tick) => ({ jumpHeld: true, jumpPressed: [5, 43, 45].includes(tick) }),
    },
    42,
    48,
  )
  expect(air[43]!.speed.y).toBeLessThan(-100)
  expect(air[43]!.capsule.jump.airJumps).toBe(1)
  expect(air[45]!.capsule.jump.pressed).toBe(45)
  expect(air[45]!.speed.y).toBeGreaterThan(air[43]!.speed.y)
})
test('a held jump halves gravity at the apex on tick 39', () => {
  const frames = run({ input: (_, tick) => ({ jumpHeld: true, jumpPressed: tick === 5 }) }, 38, 51)
  expect(frames[39]!.speed.y - frames[38]!.speed.y).toBeCloseTo(156.96 / 120, 3)
})
test('three rays carry a rider, then drop through the one-way lift on tick 30', () => {
  const frames = run(
    {
      settings: { movement: { dynamics: 'secondOrder' } },
      setup(simulation) {
        addBody2D(
          simulation,
          'lift',
          {
            type: 'kinematic',
            movedBy: 'position',
            shapes: [{ shape: 'box', size2D: { x: 100, y: 2 }, oneWay: true }],
          },
          { x: 0, y: 1 },
        )
        floor(simulation, 40)
      },
      input(simulation, tick) {
        moveBodyTo2D(simulation, 'lift', { x: (tick + 1) * 0.5, y: 1 })
        return { dropDown: tick === 30 }
      },
    },
    34,
    105,
  )
  expect(frames[29]!.capsule).toMatchObject({ hits: 3, standingOn: 'lift' })
  expect(frames[29]!.position.x).toBeCloseTo(15, 4)
  expect(frames[30]!.capsule).toMatchObject({
    standingOn: null,
    dropUntil: 54,
    steadyFrames: 0,
    supported: false,
    ignoreSupportUntil: 31,
  })
  expect(frames[104]!.capsule.standingOn).toBe('floor')
  expect(frames[104]!.position.y).toBeCloseTo(22.4, 0)
})
test('a wall slide caps the fall on tick 5 and the wall jump pushes away on tick 6', () => {
  const frames = run(
    {
      setup(simulation) {
        addBody2D(
          simulation,
          'wall',
          { type: 'static', shapes: [{ shape: 'box', size2D: { x: 10, y: 200 } }] },
          { x: 9.8, y: 0 },
        )
      },
      settings: { movement: { dynamics: 'secondOrder', wallSlideSpeed: 8, wallJump: { up: 90, away: 64 } } },
      input: (_, tick) => ({ ...right, jumpPressed: tick === 6, jumpHeld: tick >= 6 }),
    },
    5,
    10,
  )
  expect(frames[5]!.speed.y).toBeCloseTo(8)
  expect(frames[6]!.speed.x).toBeCloseTo(-64)
  expect(frames[7]!.speed.x).toBeCloseTo(-64)
  expect(frames[6]!.speed.y).toBeLessThan(-85)
})
test('a stiff hover cannot push up against a crushing ceiling', () => {
  const game = play(course(engine, { y: -12, settings: { floating: { hoverFrequency: 20 } } }))
  using own = game.own
  const { capsule } = game.state.game
  addBody2D(own, 'ceiling', { type: 'static', shapes: [{ shape: 'box', size2D: { x: 100, y: 2 } }] }, { x: 0, y: -19 })
  const input = { direction2D: { x: 0, y: 0 }, jumpHeld: false, jumpPressed: false, dropDown: false }
  for (let tick = 0; tick < 3; tick++) {
    expect(moveFloatingCapsule2D(own, capsule, input, tick)).toBe(tick === 2 ? 'crushed' : 'free')
    expect(bodyVelocity2D(own, 'hero').y).toBe(0)
  }
  removeBody2D(own, 'ceiling')
  expect(moveFloatingCapsule2D(own, capsule, input, 3)).toBe('free')
  expect(bodyVelocity2D(own, 'hero').y).toBe(-capsule.floating.maxUpSpeed)
})
test('a closing ceiling crushes on tick 7 and room resets the count on tick 8', () => {
  const frames = run(
    {
      setup(simulation) {
        floor(simulation)
        addBody2D(
          simulation,
          'ceiling',
          { type: 'kinematic', shapes: [{ shape: 'box', size2D: { x: 100, y: 2 } }] },
          { x: 0, y: -40 },
        )
      },
      input(simulation, tick) {
        if (tick === 5 || tick === 8) placeBody2D(simulation, 'ceiling', { x: 0, y: tick === 5 ? -19 : -40 })
        return {}
      },
    },
    7,
    10,
  )
  expect(frames[6]!.capsule.crushedTicks).toBe(2)
  expect(frames[7]!.result).toBe('crushed')
  expect(frames[8]!.capsule.crushedTicks).toBe(0)
})
test('a step and rising slope lift the capsule without snagging', () => {
  const frames = run(
    {
      setup(simulation) {
        floor(simulation)
        addBody2D(
          simulation,
          'step',
          { type: 'static', shapes: [{ shape: 'box', size2D: { x: 40, y: 4 } }] },
          { x: 40, y: -2 },
        )
        addBody2D(
          simulation,
          'ramp',
          {
            type: 'static',
            shapes: [
              {
                shape: 'hull',
                points2D: [
                  { x: 0, y: 0 },
                  { x: 60, y: 0 },
                  { x: 60, y: -30 },
                ],
              },
            ],
          },
          { x: 60, y: -4 },
        )
      },
      input: () => right,
    },
    40,
    85,
  )
  expect(frames[35]!.capsule.standingOn).toBe('step')
  expect(frames[35]!.position.y).toBeLessThan(-21)
  expect(frames[84]!.position.x).toBeGreaterThan(100)
  expect(frames[84]!.position.y).toBeLessThan(-38)
})
test('a corner beside the head nudges the rising capsule right on tick 5', () => {
  const frames = run(
    {
      setup(simulation) {
        floor(simulation)
        addBody2D(
          simulation,
          'overhang',
          { type: 'static', shapes: [{ shape: 'box', size2D: { x: 12, y: 2 } }] },
          { x: -9, y: -28.45 },
        )
      },
      input: (_, tick) => (tick === 5 ? press : { jumpHeld: tick > 5 }),
    },
    5,
    12,
  )
  expect(frames[5]!.position.x).toBeCloseTo(1.92)
  expect(frames[6]!.speed.y).toBeLessThan(-90)
})
test('default landings through 10 metres dip once and settle without rebound', () => {
  for (const height of [1, 5, 10, 16, 32, 80, 160]) {
    const frames = run({ y: -17.6 - height }, 5, 145)
    const positions = frames.map((frame) => frame.position.y)
    const lowest = Math.max(...positions)
    const recovery = positions.slice(positions.indexOf(lowest))
    expect(recovery.every((y, index) => !index || y <= recovery[index - 1]!)).toBe(true)
    expect(Math.abs(positions.at(-1)! + 17.6)).toBeLessThanOrEqual(frames[0]!.capsule.floating.heightTolerance)
    expect(frames.at(-1)!.speed.y).toBe(0)
    if (height === 160) {
      expect(lowest).toBeCloseTo(-17.16348, 4)
      expect(frames[85]!.capsule.landed?.speed).toBeCloseTo(222.3609, 3)
    }
  }
  const limit = run(
    {
      input(simulation, tick) {
        if (tick === 0) setBodyVelocity2D(simulation, 'hero', { x: 0, y: 224 })
        return {}
      },
    },
    2,
    60,
  )
  expect(limit[0]!.speed.y).toBeCloseTo(224 * (1 - (2 * 3 * 2 * Math.PI) / ticksPerSecond), 4)
  expect(limit.every((frame) => frame.position.y >= -17.6)).toBe(true)
  expect(limit.at(-1)!.speed.y).toBe(0)
})
test('each landing threshold gates exactly one event at tick 38', () => {
  for (const [key, threshold] of [
    ['landAirTicks', 38],
    ['landDrop', 32],
    ['appearTicks', 38],
  ] as const) {
    for (const delta of [-1, 0, 1]) {
      const frames = run({ y: -49.6, settings: { movement: { [key]: threshold + delta } } }, 37, 50)
      expect(frames.flatMap(({ capsule }) => (capsule.landed ? [capsule.landed.tick] : []))).toEqual(
        delta > 0 ? [] : [38],
      )
    }
  }
})

test('default side-view jumps clear two 16-pixel tiles in both steering modes', () => {
  for (const dynamics of ['linear', 'secondOrder'] as const) {
    const frames = run(
      {
        settings: { movement: { dynamics } },
        input: (_, tick) => ({ jumpPressed: tick === 5, jumpHeld: tick >= 5 }),
      },
      35,
      105,
    )
    const rise = frames[4]!.position.y - Math.min(...frames.map((frame) => frame.position.y))
    expect(rise).toBeGreaterThan(32)
    expect(rise).toBeLessThan(36)
    expect(frames.at(-1)!.capsule.grounded).toBe(true)
  }
})

test('a planar reset leaves the platform and clears a buffered jump and steering', () => {
  const game = play(
    course(engine, {
      settings: { movement: { dynamics: 'secondOrder' } },
      input(simulation, tick) {
        if (tick === 10) {
          resetFloatingCapsule2D(simulation, game.state.game.capsule, { x: 12, y: -17.6 })
          return {}
        }
        return tick < 10 ? { ...right, jumpPressed: tick === 6 || tick === 9, jumpHeld: true } : {}
      },
    }),
  )
  using own = game.own
  game.advance(10)
  expect(game.state.game.capsule.jump.pressed).toBe(9)
  expect(bodyVelocity2D(own, 'hero').x).toBeGreaterThan(0)
  game.advance(1)
  expect(bodyPosition2D(own, 'hero').x).toBe(12)
  expect(bodyVelocity2D(own, 'hero')).toMatchObject({ x: 0, y: 0 })
  expect(game.state.game.capsule).toMatchObject({
    appeared: 10,
    steadyFrames: 1,
    grounded: false,
    landed: null,
    jump: { pressed: null },
  })
  game.advance(3)
  expect(game.state.game.capsule.grounded).toBe(true)
})
