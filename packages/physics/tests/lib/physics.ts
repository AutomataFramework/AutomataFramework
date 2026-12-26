import { createSimulationHost, defineGame, isDown, newState, step, type Playable } from '@automataframework/core'
import {
  addBody3D,
  physicsModule3D,
  setBodyVelocity3D,
  type PhysicsEngine3D,
  type PhysicsSettings3D,
} from '../../src/index.ts'

export const start = { seed: 17, players: 2 }
export const idle = { down: [], sticks: {} }
export const point = (height: number) => ({ x: 0, y: height, z: 0 })
export function fallingGame(engine: PhysicsEngine3D) {
  return defineGame({
    modules: [physicsModule3D(engine, () => ({ gravity3D: point(-12) }))],
    systems: {
      onStart: [
        (simulation) => {
          addBody3D(
            simulation,
            'floor',
            { type: 'static', shapes: [{ shape: 'box', size3D: { x: 12, y: 1, z: 12 } }] },
            point(-0.5),
          )
          addBody3D(
            simulation,
            'box',
            { type: 'rigidbody', lockRotation: true, shapes: [{ shape: 'box', size3D: { x: 1, y: 1, z: 1 } }] },
            point(3),
          )
        },
      ],
      onTick: [
        (simulation) => {
          if (isDown(simulation, 'jump', 1)) setBodyVelocity3D(simulation, 'box', point(3))
        },
      ],
    },
  })
}

export function play<GameState>(game: Playable<GameState>) {
  const own = createSimulationHost()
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

export const fallingBox = (engine: PhysicsEngine3D) => play(fallingGame(engine))
/** A running game whose physics world has no bodies yet. */
export const emptyWorld = (engine: PhysicsEngine3D, settings: PhysicsSettings3D = {}) =>
  play(defineGame({ modules: [physicsModule3D(engine, () => settings)] }))
