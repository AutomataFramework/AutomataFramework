import { createSimulationHost, newState, step, type Game } from '@automataframework/core'
import { addBody3D, startPhysics3D, setBodyVelocity3D, type PhysicsEngine3D } from '../../src/index.ts'

export const start = { seed: 17, players: 2 }
export const idle = { down: [], sticks: {} }
export const point = (height: number) => ({ x: 0, y: height, z: 0 })
export function fallingGame(engine: PhysicsEngine3D): Game<number> {
  return {
    init(_start, _world, simulation) {
      startPhysics3D(simulation, engine, { gravity3D: point(-12) })
      addBody3D(
        simulation,
        'floor',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 12, y: 1, z: 12 } }] },
        point(-0.5),
      )
      addBody3D(
        simulation,
        'box',
        { type: 'dynamic', lockRotation: true, shapes: [{ shape: 'box', size3D: { x: 1, y: 1, z: 1 } }] },
        point(3),
      )
      return 0
    },
    update(state, inputs, simulation) {
      if (inputs[1]?.down.includes('jump')) setBodyVelocity3D(simulation, 'box', point(3))
      return state
    },
  }
}

export function fallingBox(engine: PhysicsEngine3D) {
  const own = createSimulationHost()
  const game = fallingGame(engine)
  let state = newState(game, start, own)
  return {
    own,
    game,
    get state() {
      return state
    },
    advance(ticks: number) {
      for (let tick = 0; tick < ticks; tick++) state = step(game, state, [idle, idle])
    },
  }
}
