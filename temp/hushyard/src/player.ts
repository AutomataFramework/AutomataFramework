import {
  animationPlayback,
  clampLength2D,
  gameTick,
  isDown,
  playSound,
  stick,
  ticksPerSecond,
  wasPressed,
  yawQuaternion,
  angleOf,
} from '@automataframework/core'
import {
  cameras3D,
  clips,
  moveDirection,
  placeFigure,
  playAnimation3D,
  pose,
  readLook,
  setAnimation3D,
  stepFigures,
  stepOrbitCamera,
} from '@automataframework/3d/scene'
import {
  capsuleCameraTarget,
  capsuleFeet,
  moveFloatingCapsule3D,
  updateFloatingCapsule,
  worldQuery3D,
} from '@automataframework/physics'
import { makeNoise } from './noise.ts'
import { flatDistance, type Play } from './things.ts'

const run = 4.3
/** The share of full speed that Hush allows. */
const hushed = 0.42
const strideLength = 0.95
const boards = 1.45

export const cameraSettings = cameras3D({
  format: 4,
  orbit: {
    distance: 4.6,
    pitch: -24,
    fieldOfView: 58,
    pitchLow: -65,
    pitchHigh: 8,
  },
  shoulder: { headHeight: 1.25, armRadius: 0.25 },
})

export function movePlayer(simulation: Play) {
  const { game } = simulation
  const { player } = game
  const [x, y] = stick(simulation, 'move')
  const push = clampLength2D({ x, y }, game.caughtAt < 0 && isDown(simulation, 'hush') ? hushed : 1)
  const direction3D = moveDirection(game.caughtAt < 0 ? push : { x: 0, y: 0 }, game.camera.yaw)
  updateFloatingCapsule(simulation, player)
  moveFloatingCapsule3D(
    simulation,
    player,
    { direction3D, jumpPressed: false, jumpHeld: false, sprint: false },
    gameTick(simulation),
    { speed: run, acceleration: 26, deceleration: 34 },
  )
  const feet = capsuleFeet(simulation, player)
  // Rapier moves the body after this system, so this is the step it took on the last tick.
  const step = flatDistance(feet, game.feet3D)
  game.feet3D = feet
  game.speed = step * ticksPerSecond
  tread(simulation, step)
}

/** The faster the footfall, the farther it carries. Boards creak, and every song you hold hums along. */
export function footfall(speed: number, ground: string | null, carried: number) {
  const share = speed / run
  return (1.1 + 7 * share * share) * (ground === 'wood' ? boards : 1) * (1 + carried * 0.08)
}

function tread(simulation: Play, step: number) {
  const { game } = simulation
  if (game.speed < 0.3) return
  game.stride += step
  if (game.stride < strideLength) return
  game.stride = 0
  const { ground } = game.player
  const loudness = footfall(game.speed, ground, game.carried)
  makeNoise(simulation, game.feet3D, loudness, 'step')
  playSound(simulation, ground === 'wood' ? 'step-wood' : 'step-stone', {
    position3D: game.feet3D,
    volume: Math.min(1, loudness / 9),
    pitch: 0.12,
  })
}

export function moveFigure(simulation: Play) {
  const { feet3D, player, speed } = simulation.game
  const actor = simulation.entities.queryFirst(pose)!
  if (speed > 0.2) {
    if (!actor.has(animationPlayback)) playAnimation3D(simulation, actor, 'stride')
    setAnimation3D(simulation, actor, 'speed', (1.7 * speed) / run)
  } else if (actor.has(animationPlayback)) {
    actor.remove(animationPlayback)
    actor.get(clips)!.layers.length = 0
  }
  placeFigure(actor, {
    position3D: { ...feet3D },
    rotation3D: yawQuaternion(angleOf(player.facing3D.x, player.facing3D.z)),
  })
  stepFigures(simulation.entities)
}

export function followPlayer(simulation: Play) {
  const { game } = simulation
  const { player } = game
  game.camera = stepOrbitCamera(
    simulation,
    game.camera,
    {
      look: readLook(simulation),
      recenter: wasPressed(simulation, 'recenter'),
      // This names the player's own body, so the camera does not back into it.
      target: capsuleCameraTarget(simulation, player),
    },
    worldQuery3D(simulation),
    gameTick(simulation),
    cameraSettings,
  )
}
