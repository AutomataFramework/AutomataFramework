import type { Simulation } from '@automataframework/core'
import { Events, checkpoint, clamp, clampLength2D, distance2D, stick, win } from '@automataframework/core'
import { coinPlaces, placeCoin, yard } from './things.ts'

// The game's size in public/automata.json, less the square's 16 pixels, so the square stays in the picture.
const right = 320 - 16
const bottom = 180 - 16

/** The player walks with the arrow keys or a stick. Two arrow keys at once go no faster than one. */
export function movePlayer(simulation: Simulation) {
  const store = simulation.shared(yard)
  const { player } = store.get()
  const [x, y] = stick(simulation, 'move')
  const push = clampLength2D({ x, y }, 1)
  if (!push.x && !push.y) return
  store.setKey('player', {
    ...player,
    x: clamp(player.x + push.x * player.speed, 0, right),
    y: clamp(player.y + push.y * player.speed, 0, bottom),
  })
}

/** Each coin is a checkpoint, where the game saves itself. The last one wins. */
export function reachCoin(simulation: Simulation) {
  const store = simulation.shared(yard)
  const things = store.get()
  const playerHasCoin = distance2D(things.player, things.coin) < 12
  if (!playerHasCoin) return
  const reached = things.reached + 1
  store.setKey('reached', reached)
  checkpoint(simulation)
  if (reached === coinPlaces.length) return win(simulation)
  simulation.trigger(Events.teleported, undefined)
  placeCoin(simulation)
}
