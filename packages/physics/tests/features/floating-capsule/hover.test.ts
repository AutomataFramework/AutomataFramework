import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  step,
  newState,
  ticksPerSecond,
  recordPlay,
  replayPlay,
  serialize,
  restoreState,
  hashState,
} from '@automataframework/core'
import {
  bodyPosition3D,
  bodyVelocity3D,
  capsuleFeet3D,
  placeBody3D,
  setBodyVelocity3D,
  type FloatingCapsule3D,
} from '../../../src/index.ts'
import { groundGame } from '../../fixtures/capsule-ground/game.ts'
import { idle, point, start } from '../../lib/physics.ts'

function run(
  game: ReturnType<typeof groundGame>,
  check: (advance: (ticks: number) => FloatingCapsule3D, own: import('@automataframework/core').SimulationHost) => void,
) {
  const own = createSimulationHost()
  try {
    let state = newState(game, start, own)
    check((ticks) => {
      for (let tick = 0; tick < ticks; tick++) state = step(game, state, [idle, idle])
      return state.game
    }, own)
  } finally {
    own.destroy()
  }
}
const position = (own: import('@automataframework/core').SimulationHost) => bodyPosition3D(own, 'player')

test('PHY-29 a drop settles in under a second and stays exactly still', () => {
  run(groundGame({ x: -2, y: 2, z: 0 }), (advance, own) => {
    const capsule = advance(ticksPerSecond - 1)
    const rest = position(own)
    const feet = point(0)
    expect(capsuleFeet3D(own, capsule, feet)).toBe(feet)
    expect(Math.abs(feet.y)).toBeLessThanOrEqual(capsule.floating.heightTolerance)
    expect(bodyVelocity3D(own, 'player').y).toBe(0)
    for (let tick = 0; tick < 300; tick++) {
      advance(1)
      expect(position(own)).toEqual(rest)
    }
  })
})

test('PHY-30 four held ticks ground the capsule and one miss clears it', () => {
  run(groundGame({ x: -2, y: 1.1, z: 0 }), (advance, own) => {
    for (let tick = 1; tick <= 4; tick++) {
      const capsule = advance(1)
      expect(capsule.steadyFrames).toBe(tick)
      expect(capsule.grounded).toBe(tick === 4)
    }
    placeBody3D(own, 'player', point(3))
    expect(advance(1)).toMatchObject({ steadyFrames: 0, grounded: false, hits: 0 })
  })
})

test('PHY-31 slope follows the ramp and the nearest ray chooses the upper step', () => {
  run(groundGame({ x: 0, y: 1.1, z: 12 }), (advance, own) => {
    const capsule = advance(1)
    expect(capsule.hits).toBeGreaterThanOrEqual(2)
    expect(capsule.slopeNormal3D.x).toBeCloseTo(-Math.sin(Math.PI / 9), 3)
    expect(capsule.slopeNormal3D.y).toBeCloseTo(Math.cos(Math.PI / 9), 3)
    placeBody3D(own, 'player', { x: -0.1, y: 1.4, z: 6 })
    setBodyVelocity3D(own, 'player', point(0))
    const edge = advance(20)
    expect(edge.hits).toBe(5)
    expect(edge.ground).toBe('upper')
    expect(capsuleFeet3D(own, edge).y).toBeCloseTo(0.3, 4)
  })
})

test('PHY-32 the last ray holds for two seconds until the capsule walks clear', () => {
  for (const forgiving of [true, false]) {
    run(
      groundGame({ x: -0.1, y: 1.1, z: 0 }, forgiving ? {} : { edgeSlop: 0, edgeSpeedBonus: 0, edgeExtraSpeed: 0 }),
      (advance, own) => {
        advance(4)
        setBodyVelocity3D(own, 'player', { x: 1, y: 0, z: 0 })
        advance(12)
        setBodyVelocity3D(own, 'player', point(1))
        const edge = advance(1)
        expect(edge.hits).toBe(1)
        expect(edge.grounded).toBe(forgiving)
        if (!forgiving) return
        setBodyVelocity3D(own, 'player', point(0))
        for (let tick = 0; tick < 120; tick++) {
          const capsule = advance(1)
          expect(capsule.grounded).toBe(true)
          expect(capsule.hits).toBeLessThan(capsule.floating.leanRays)
          expect(Math.abs(capsuleFeet3D(own, capsule).y)).toBeLessThanOrEqual(
            capsule.floating.heightTolerance + capsule.floating.edgeSlop,
          )
        }
        setBodyVelocity3D(own, 'player', { x: 1, y: 0, z: 0 })
        expect(advance(12)).toMatchObject({ hits: 0, grounded: false })
        expect(bodyVelocity3D(own, 'player').y).toBeLessThan(0)
      },
    )
  }
})

test('PHY-32 edge slop alone keeps a high last ray steady', () => {
  for (const edgeSlop of [0, 0.25]) {
    run(groundGame({ x: 0.1, y: 1.32, z: 0 }, { edgeSlop }), (advance, own) => {
      const capsule = advance(1)
      expect(capsule.hits).toBe(1)
      expect(capsule.steadyFrames).toBe(edgeSlop ? 1 : 0)
      expect(bodyVelocity3D(own, 'player').y === 0).toBe(edgeSlop > 0)
    })
  }
})

test('PHY-34 a recording and a mid-run JSON restore give the same final hash', () => {
  const game = groundGame({ x: -2, y: 2, z: 6 })
  const frames = Array.from({ length: 600 }, (_, tick) => [
    { down: [tick % 480 < 240 ? 'right' : 'left'], sticks: {} },
    idle,
  ])
  run(game, (_advance, own) => {
    const recording = recordPlay(game, start)
    for (const inputs of frames) recording.push(inputs)
    const play = recording.finish()
    expect(replayPlay(game, play).same).toBe(true)
    let state = newState(game, start, own)
    for (const inputs of frames.slice(0, 300)) state = step(game, state, inputs)
    const loaded = restoreState<FloatingCapsule3D>(JSON.parse(JSON.stringify(serialize(state))), own)
    if (!loaded.ok) throw new Error(loaded.missing)
    state = loaded.state
    for (const inputs of frames.slice(300)) state = step(game, state, inputs)
    expect(hashState(state)).toBe(play.end.hash)
  })
})
