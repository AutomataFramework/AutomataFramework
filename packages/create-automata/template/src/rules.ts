import type { Simulation } from '@automataframework/core'
import { Events, checkpoint, clamp, clampLength2D, distance2D, stick, win } from '@automataframework/core'
import { coinPlaces, placeCoin, yard } from './things.ts'

// The game's size in public/automata.json, less the square's 16 pixels, so the square stays in the picture.
const right = 320 - 16
const bottom = 180 - 16

/** The player walks with the arrow keys or a stick. Two arrow keys at once go no faster than one. */
export function movePlayer(simulation: Simulation) {
  const { player } = simulation.shared(yard)
  const [x, y] = stick(simulation, 'move')
  const push = clampLength2D({ x, y }, 1)
  player.x = clamp(player.x + push.x * player.speed, 0, right)
  player.y = clamp(player.y + push.y * player.speed, 0, bottom)
}

/** Each coin is a checkpoint, where the game saves itself. The last one wins. */
export function reachCoin(simulation: Simulation) {
  const things = simulation.shared(yard)
  const playerHasCoin = distance2D(things.player, things.coin) < 12
  if (!playerHasCoin) return
  things.reached += 1
  checkpoint(simulation)
  if (things.reached === coinPlaces.length) return win(simulation)
  simulation.trigger(Events.teleported, undefined)
  placeCoin(simulation)
}
