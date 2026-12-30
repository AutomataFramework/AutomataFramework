import type { Simulation } from '@automataframework/core'
import { moveDirection } from '@automataframework/3d/scene'
import {
  angleOf,
  checkpoint,
  clamp,
  clampLength2D,
  cosine,
  distance3D,
  hint,
  secondOrderAngleState,
  secondOrderState2D,
  secondsFromTicks,
  sine,
  stepSecondOrder2D,
  stepSecondOrderAngle,
  stick,
  win,
} from '@automataframework/core'
import { camera } from './camera.ts'
import { starterMovement, starterTurn } from './responses.ts'
import { coinPlaces, placeCoin, yard } from './things.ts'

// How far from the middle of the yard the player may go, in metres.
const across = 4
const along = 3.08
const seconds = secondsFromTicks(1)

/** The player walks with the WASD keys or a stick, where the camera looks. Two keys at once go no faster than one. */
export function movePlayer(simulation: Simulation) {
  const [x, y] = stick(simulation, 'move')
  const store = simulation.shared(yard)
  const { player } = store.get()
  const { position3D, speed, facing3D } = player
  const direction = moveDirection(clampLength2D({ x, y }, 1), simulation.shared(camera).get().yaw)
  const wanted = { x: direction.x * speed, y: direction.z * speed }
  // Older saves hold only the direction the player faced.
  const velocity2D = stepSecondOrder2D(player.velocity2D ?? secondOrderState2D(), wanted, starterMovement, seconds)
  const turn = player.facing ?? secondOrderAngleState(angleOf(facing3D.x, facing3D.z))
  const heading = x || y ? angleOf(direction.x, direction.z) : turn.previousTarget
  const facing = stepSecondOrderAngle(turn, heading, starterTurn, seconds)
  const atRest = facing.velocity === 0 && facing.value === turn.value
  store.setKey('player', {
    ...player,
    velocity2D,
    facing,
    facing3D: atRest ? facing3D : { x: sine(facing.value), y: 0, z: cosine(facing.value) },
    position3D: {
      ...position3D,
      x: clamp(position3D.x + velocity2D.value2D.x, -across, across),
      z: clamp(position3D.z + velocity2D.value2D.y, -along, along),
    },
  })
}

/** Each coin is a checkpoint, where the game saves itself. The last one wins. */
export function reachCoin(simulation: Simulation) {
  const store = simulation.shared(yard)
  const things = store.get()
  const playerHasCoin = distance3D(things.player.position3D, things.coin.position3D) < 0.5
  if (!playerHasCoin) return
  const reached = things.reached + 1
  store.setKey('reached', reached)
  checkpoint(simulation)
  if (reached === coinPlaces.length) return win(simulation)
  placeCoin(simulation)
}

export function showCoin(simulation: Simulation) {
  const { position3D } = simulation.shared(yard).get().coin
  hint(simulation, { label: 'target', at: { ...position3D, y: 1.4 } })
}
