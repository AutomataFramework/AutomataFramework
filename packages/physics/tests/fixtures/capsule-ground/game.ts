import type { Game, Vector3D } from '@automataframework/core'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyVelocity3D,
  loadPhysics3D,
  setBodyVelocity3D,
  startPhysics3D,
  updateFloatingCapsule3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
} from '../../../src/index.ts'

const engine = await loadPhysics3D()

function floor(
  own: import('@automataframework/core').SimulationHost,
  id: string,
  x: number,
  y: number,
  width: number,
  z = 0,
  angle = 0,
) {
  addBody3D(
    own,
    id,
    { type: 'fixed', shapes: [{ shape: 'box', ground: id, size3D: { x: width, y: 1, z: 4 } }] },
    { x, y: y - 0.5, z },
    { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) },
  )
}

export function groundGame(position3D: Vector3D, settings?: FloatingSettings3D): Game<FloatingCapsule3D> {
  return {
    init(_start, _world, simulation) {
      startPhysics3D(simulation, engine)
      floor(simulation, 'flat', -3, 0, 6)
      floor(simulation, 'lower', -2, 0, 4, 6)
      floor(simulation, 'upper', 2, 0.3, 4, 6)
      floor(simulation, 'ramp', 0, 0, 6, 12, Math.PI / 9)
      return addFloatingCapsule3D(simulation, 'player', position3D, settings)
    },
    update(state, inputs, simulation) {
      const push = inputs[0]?.down
      if (push?.length) {
        const velocity = bodyVelocity3D(simulation, 'player')
        velocity.x = push.includes('right') ? 1 : -1
        setBodyVelocity3D(simulation, 'player', velocity)
      }
      updateFloatingCapsule3D(simulation, state.game)
      return state
    },
  }
}
