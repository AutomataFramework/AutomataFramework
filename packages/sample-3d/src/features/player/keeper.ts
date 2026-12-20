import { stick, clampLength2D, wasPressed, isDown } from '@automataframework/core'
import { moveDirection3D } from '@automataframework/3d/scene'
import {
  addFloatingCapsule3D,
  placeBody3D,
  setBodyVelocity3D,
  worldQuery3D,
  moveFloatingCapsule3D,
  updateFloatingCapsule3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'
import { appearAt3D, type WorldPlay3D } from '@automataframework/worlds/play'
import type { Harbour } from '../world/harbour.ts'
import type { Settings } from '../settings/settings.ts'

export function keeper(world: Harbour, play: WorldPlay3D, settings: Settings) {
  const capsule = addFloatingCapsule3D('keeper', { x: 0, y: 0, z: 0 }, settings.movement.floating)
  if (!appearAt3D(play, capsule, world.scene, 'start', worldQuery3D(), 0))
    throw new Error('Place the keeper above the quay.')
  return capsule
}
export function walk(capsule: FloatingCapsule3D, yaw: number, tick: number, settings: Settings) {
  const [x, y] = stick('move')
  const direction3D = moveDirection3D(clampLength2D({ x, y }, 1), yaw)
  updateFloatingCapsule3D(capsule)
  moveFloatingCapsule3D(
    capsule,
    { direction3D, jumpPressed: wasPressed('jump'), jumpHeld: isDown('jump'), sprint: false },
    tick,
    settings.movement.movement,
  )
}

export function returnToCheckpoint(play: WorldPlay3D, capsule: FloatingCapsule3D, tick: number) {
  placeBody3D(capsule.id, play.respawn3D!)
  setBodyVelocity3D(capsule.id, { x: 0, y: 0, z: 0 })
  play.appearedAt = tick
  play.fallAt = null
  capsule.grounded = false
  capsule.steadyFrames = 0
  capsule.ground = null
  capsule.landed = null
  if ('motion' in capsule) delete capsule.motion
}
