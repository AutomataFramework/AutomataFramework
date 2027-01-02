// The camera goes all the way round Oti, an eighth of a turn at a time.
import { heldTicks, wasPressed } from '@automataframework/core'
import type { Play } from './state.ts'

const eighth = Math.PI / 4
/** Held down, it goes on turning after this many ticks. */
const again = 20

export function orbit(simulation: Play) {
  const { game } = simulation
  for (const [action, way] of [
    ['turn-left', -1],
    ['turn-right', 1],
  ] as const) {
    const held = heldTicks(simulation, action)
    if (wasPressed(simulation, action) || (held > again && held % 12 === 0)) game.turn += way
  }
  const goal = game.turn * eighth
  const left = goal - game.yaw
  game.yaw = left < 0.002 && left > -0.002 ? goal : game.yaw + left * 0.16
}
