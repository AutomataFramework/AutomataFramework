import { defineGame, isDown, type Simulation, type Vector3D } from '@automataframework/core'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyVelocity3D,
  loadPhysics3D,
  physicsModule3D,
  setBodyVelocity3D,
  updateFloatingCapsule3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
} from '../../../src/index.ts'

const engine = await loadPhysics3D()

function floor(simulation: Simulation, id: string, x: number, y: number, width: number, z = 0, angle = 0) {
  addBody3D(
    simulation,
    id,
    { type: 'static', shapes: [{ shape: 'box', ground: id, size3D: { x: width, y: 1, z: 4 } }] },
    { x, y: y - 0.5, z },
    { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) },
  )
}

/** `move` runs on each tick after the capsule has read the ground. */
export function groundGame(
  position3D: Vector3D,
  settings?: FloatingSettings3D,
  move?: (simulation: Simulation, capsule: FloatingCapsule3D) => void,
) {
  return defineGame<[], FloatingCapsule3D>({
    modules: [physicsModule3D(engine)],
    start(_options, simulation) {
      floor(simulation, 'flat', -3, 0, 6)
      floor(simulation, 'lower', -2, 0, 4, 6)
      floor(simulation, 'upper', 2, 0.3, 4, 6)
      floor(simulation, 'ramp', 0, 0, 6, 12, Math.PI / 9)
      return addFloatingCapsule3D(simulation, 'player', position3D, settings)
    },
    systems: {
      onTick: [
        (simulation) => {
          const right = isDown(simulation, 'right')
          if (right || isDown(simulation, 'left')) {
            const velocity = bodyVelocity3D(simulation, 'player')
            velocity.x = right ? 1 : -1
            setBodyVelocity3D(simulation, 'player', velocity)
          }
          const capsule = simulation.state.game
          updateFloatingCapsule3D(simulation, capsule)
          move?.(simulation, capsule)
        },
      ],
    },
  })
}
