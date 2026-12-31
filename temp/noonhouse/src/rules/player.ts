import { clamp, clampLength2D, gameTick, playSound, stick } from '@automataframework/core'
import { cameras3D, moveDirection, readLook, stepFirstPersonCamera } from '@automataframework/3d/scene'
import {
  capsuleCameraTarget,
  capsuleFeet,
  moveFloatingCapsule3D,
  updateFloatingCapsule,
  worldQuery3D,
} from '@automataframework/physics'
import { dome } from './plan.ts'
import { type Play, flatDistance, heldThing } from './state.ts'

const walk = 3.1
const burdened = 2.3
const stride = 0.78

export const cameraSettings = cameras3D({
  format: 4,
  firstPerson: {
    headHeight: 1.62,
    fieldOfView: 54,
    fieldOfViewMost: 82,
    near: 0.06,
    armRadius: 0.14,
    bobVertical: 0.02,
    bobHorizontal: 0.012,
    bobNod: 0.25,
    strafeRoll: 0.9,
    turnRoll: 0.4,
    hideHead: false,
  },
})

export function movePlayer(simulation: Play) {
  const { game } = simulation
  const { player } = game
  const [x, y] = stick(simulation, 'move')
  const direction3D = moveDirection(game.noonAt < 0 ? clampLength2D({ x, y }, 1) : { x: 0, y: 0 }, game.camera.yaw)
  updateFloatingCapsule(simulation, player)
  moveFloatingCapsule3D(
    simulation,
    player,
    { direction3D, jumpPressed: false, jumpHeld: false, sprint: false },
    gameTick(simulation),
    {
      speed: heldThing(game)?.kind === 'stone' ? burdened : walk,
      acceleration: 22,
      deceleration: 30,
    },
  )
  const feet = capsuleFeet(simulation, player)
  game.stride += flatDistance(feet, game.feet3D)
  game.feet3D = feet
  if (game.stride < stride) return
  game.stride = 0
  playSound(simulation, 'step', {
    volume: heldThing(game)?.kind === 'stone' ? 0.5 : 0.32,
    pitch: 0.12,
  })
}

export function lookAround(simulation: Play) {
  const { game } = simulation
  game.camera = stepFirstPersonCamera(
    simulation,
    game.camera,
    {
      look: readLook(simulation),
      recenter: false,
      target: capsuleCameraTarget(simulation, game.player),
    },
    worldQuery3D(simulation),
    gameTick(simulation),
    cameraSettings,
  )
  if (game.noonAt >= 0) watchTheDial(game)
}

/** At noon the head turns by itself to the dial and the opening roof. */
function watchTheDial({ camera, feet3D }: Play['game']) {
  const [east, south] = [dome.x - feet3D.x, dome.z - feet3D.z]
  const far = Math.hypot(east, south)
  const wanted = far < 0.8 ? camera.yaw : (Math.atan2(east, -south) * 180) / Math.PI
  const left = ((((wanted - camera.yaw + 180) % 360) + 360) % 360) - 180
  const rise = clamp((Math.atan2(3.1, far) * 180) / Math.PI, 18, 38)
  camera.yaw += clamp(left * 0.03, -1.2, 1.2)
  camera.pitch += clamp((rise - camera.pitch) * 0.03, -0.8, 0.8)
}
