import type { Simulation } from '@automataframework/core'
import { moveDirection3D } from '@automataframework/3d/scene'
import { checkpoint, clamp, clampLength2D, distance3D, hint, stick, win } from '@automataframework/core'
import { camera } from './camera.ts'
import { coinPlaces, placeCoin, yard } from './things.ts'

// How far from the middle of the yard the player may go, in metres.
const across = 4
const along = 3.08

/** The player walks with the WASD keys or a stick, where the camera looks. Two keys at once go no faster than one. */
export function movePlayer(simulation: Simulation) {
  const { player } = simulation.shared(yard)
  const [x, y] = stick(simulation, 'move')
  if (!x && !y) return
  player.facing3D = moveDirection3D(clampLength2D({ x, y }, 1), simulation.shared(camera).yaw)
  const { position3D, facing3D, speed } = player
  position3D.x = clamp(position3D.x + facing3D.x * speed, -across, across)
  position3D.z = clamp(position3D.z + facing3D.z * speed, -along, along)
}

/** Each coin is a checkpoint, where the game saves itself. The last one wins. */
export function reachCoin(simulation: Simulation) {
  const things = simulation.shared(yard)
  const playerHasCoin = distance3D(things.player.position3D, things.coin.position3D) < 0.5
  if (!playerHasCoin) return
  things.reached += 1
  checkpoint(simulation)
  if (things.reached === coinPlaces.length) return win(simulation)
  placeCoin(simulation)
}

export function showCoin(simulation: Simulation) {
  const { position3D } = simulation.shared(yard).coin
  hint(simulation, { label: 'target', at: { ...position3D, y: 1.4 } })
}
