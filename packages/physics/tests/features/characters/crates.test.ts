import { test, expect } from 'bun:test'
import { defineGame, hashState, restoreState, serialize, step, gameTick } from '@automataframework/core'
import {
  addBody2D,
  addFloatingCapsule2D,
  bodyPosition2D,
  bodyVelocity2D,
  loadPhysics2D,
  moveFloatingCapsule2D,
  physicsModule2D,
  type FloatingCapsule2D,
} from '../../../src/2d.ts'
import { course, floor } from '../../fixtures/capsule-2d/game.ts'
import { idle, play } from '../../lib/physics.ts'

const engine = await loadPhysics2D()
test('a top-down push ends at tick 36 and damping stops the crate within 240 more ticks', () => {
  const game = play(
    course(engine, {
      mode: 'topDown',
      y: 0,
      setup(simulation) {
        addBody2D(
          simulation,
          'crate',
          {
            type: 'rigidbody',
            linearDamping: 6,
            lockRotation: true,
            shapes: [{ shape: 'box', size2D: { x: 16, y: 16 } }],
          },
          { x: 24, y: 0 },
        )
      },
      input: (_, tick) => ({ direction2D: { x: tick < 36 ? 1 : tick < 50 ? -1 : 0, y: 0 } }),
    }),
  )
  using own = game.own
  game.advance(36)
  const pushed = bodyPosition2D(own, 'crate').x
  expect(pushed).toBeGreaterThan(24)
  game.advance(12)
  expect(bodyVelocity2D(own, 'crate').x).toBeGreaterThan(0)
  const saved = JSON.parse(JSON.stringify(serialize(game.state)))
  game.advance(228)
  expect(bodyVelocity2D(own, 'crate').x).toBe(0)
  expect(bodyPosition2D(own, 'crate').x).toBeGreaterThan(pushed)
  const hash = hashState(game.state)
  const restored = restoreState<typeof game.state.game>(saved, own)
  if (!restored.ok) throw Error(restored.missing)
  let state = restored.state
  for (let tick = 0; tick < 228; tick++) state = step(game.game, state, [idle, idle])
  expect(hashState(state)).toBe(hash)
})
test('only the capsule crosses a one-way floor and lands on its way back', () => {
  const game = play(
    course(engine, {
      y: 18,
      settings: { movement: { jumpSpeed: 126 } },
      setup(simulation) {
        floor(simulation, 0, true)
        addBody2D(
          simulation,
          'launch',
          {
            type: 'static',
            shapes: [{ shape: 'box', size2D: { x: 24, y: 2 } }],
          },
          { x: 0, y: 36.6 },
        )
        for (const side of [-1, 1]) {
          addBody2D(
            simulation,
            'crate' + side,
            {
              type: 'rigidbody',
              gravityScale: 0,
              velocity2D: { x: 0, y: -side * 90 },
              shapes: [{ shape: 'box', size2D: { x: 8, y: 8 } }],
            },
            { x: 48 * side, y: 12 * side },
          )
        }
      },
      input: (_, tick) => ({ jumpPressed: tick === 3, jumpHeld: tick >= 3 }),
    }),
  )
  using own = game.own
  game.advance(32)
  expect(bodyPosition2D(own, 'hero').y).toBeLessThan(-20)
  expect(game.state.game.capsule.standingOn).toBeNull()
  expect(bodyPosition2D(own, 'crate-1').y).toBeLessThan(-3)
  expect(bodyPosition2D(own, 'crate1').y).toBeGreaterThan(5)
  game.advance(90)
  expect(game.state.game.capsule.standingOn).toBe('floor')
  expect(bodyPosition2D(own, 'hero').y).toBeCloseTo(-17.6, 0)
})
test('top down turns off only the capsule gravity and ignores jump input', () => {
  const game = play(
    defineGame<[], FloatingCapsule2D>({
      modules: [physicsModule2D(engine)],
      start(_, simulation) {
        addBody2D(simulation, 'ball', { type: 'rigidbody', shapes: [{ shape: 'circle', radius: 4 }] }, { x: 50, y: 0 })
        return addFloatingCapsule2D(simulation, 'hero', { x: 0, y: 0 }, { mode: 'topDown' })
      },
      systems: {
        onTick: [
          (simulation) => {
            moveFloatingCapsule2D(
              simulation,
              simulation.game,
              { direction2D: { x: 0, y: 0 }, jumpHeld: true, jumpPressed: true, dropDown: false },
              gameTick(simulation),
            )
          },
        ],
      },
    }),
  )
  using own = game.own
  game.advance(60)
  expect(bodyPosition2D(own, 'ball').y).toBeGreaterThan(70)
  expect(bodyPosition2D(own, 'hero').y).toBe(0)
})
