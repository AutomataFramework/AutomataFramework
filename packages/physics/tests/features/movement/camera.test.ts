import { expect, test } from 'bun:test'
import { gameTick, hashState, simulationOf } from '@automataframework/core'
import { bodyVelocity3D, capsuleCameraTarget, capsuleFeet, moveFloatingCapsule3D } from '../../../src/index.ts'
import { groundGame } from '../../fixtures/capsule-ground/game.ts'
import { play, point } from '../../lib/physics.ts'

function record() {
  let impacts = 0
  const outputs: (string | ReturnType<typeof capsuleCameraTarget>)[] = []
  const game = groundGame({ x: -3, y: 5, z: 0 }, {}, (simulation, capsule) => {
    moveFloatingCapsule3D(
      simulation,
      capsule,
      {
        direction3D: point(0),
        jumpPressed: false,
        jumpHeld: false,
        sprint: false,
      },
      gameTick(simulation),
    )
    capsule.stepPhase = 2.25
    capsule.facing3D = { x: 3, y: 0, z: 4 }
    const target = capsuleCameraTarget(simulation, capsule)
    expect(target).toEqual({
      body: 'player',
      position3D: capsuleFeet(simulation, capsule),
      velocity3D: bodyVelocity3D(simulation, capsule.id),
      facing3D: { x: 0.6, y: 0, z: 0.8 },
      grounded: capsule.supported ?? capsule.grounded,
      landed: capsule.landed?.speed ?? 0,
      stridePhase: 2.25,
    })
    if (capsule.landed) {
      expect(target.landed).toBeGreaterThan(0)
      expect(target.grounded).toBe(true)
      impacts++
    }
    outputs.push(target)
  })
  const run = play(game)
  using own = run.own
  const simulation = simulationOf(own)!
  for (let tick = 0; tick < 90; tick++) {
    run.advance(1)
    expect(capsuleCameraTarget(simulation, run.state.game).landed).toBe(0)
    outputs.push(hashState(run.state))
  }
  expect(impacts).toBe(1)
  return outputs
}

test('the camera follows the feet and sees impact speed only on the landing tick', () => {
  expect(record()).toEqual(record())
})
