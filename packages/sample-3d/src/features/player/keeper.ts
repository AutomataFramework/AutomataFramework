import { type Simulation, stick, clampLength2D, wasPressed, isDown } from '@automataframework/core'
import { moveDirection3D } from '@automataframework/3d/scene'
import {
  addFloatingCapsule3D,
  worldQuery3D,
  moveFloatingCapsule3D,
  updateFloatingCapsule3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'
import { appearAt3D, type WorldPlay3D } from '@automataframework/worlds/play'
import type { Harbour } from '../world/harbour.ts'
import type { Settings } from '../settings/settings.ts'

export function keeper(simulation: Simulation, world: Harbour, play: WorldPlay3D, settings: Settings) {
  const capsule = addFloatingCapsule3D(simulation, 'keeper', { x: 0, y: 0, z: 0 }, settings.movement.floating)
  if (!appearAt3D(simulation, play, capsule, world.scene, 'start', worldQuery3D(simulation), 0))
    throw new Error('Place the keeper above the quay.')
  return capsule
}
export function walk(
  simulation: Simulation,
  capsule: FloatingCapsule3D,
  yaw: number,
  tick: number,
  settings: Settings,
) {
  const [x, y] = stick(simulation, 'move')
  const direction3D = moveDirection3D(clampLength2D({ x, y }, 1), yaw)
  updateFloatingCapsule3D(simulation, capsule)
  moveFloatingCapsule3D(
    simulation,
    capsule,
    { direction3D, jumpPressed: wasPressed(simulation, 'jump'), jumpHeld: isDown(simulation, 'jump'), sprint: false },
    tick,
    settings.movement.movement,
  )
}
