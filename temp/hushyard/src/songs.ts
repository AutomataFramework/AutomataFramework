import { gameTick, hint, lose, playSound, secondsFromTicks, ticksFromSeconds, win } from '@automataframework/core'
import { addBody3D, removeBody3D } from '@automataframework/physics'
import { wake } from './listeners.ts'
import { makeNoise } from './noise.ts'
import { type Play, at, flatDistance, gate3D } from './things.ts'

const grasp = 1.05
const fall = ticksFromSeconds(0.9)
export const gateHeight = 2.6
export const gateRises = ticksFromSeconds(1.6)

export function shutGate(simulation: Play) {
  addBody3D(
    simulation,
    'gate-bars',
    // On its own layer, so the camera looks through the bars.
    {
      type: 'static',
      shapes: [{ shape: 'box', layer: 'props', size3D: at(0.16, gateHeight, 2.1) }],
    },
    at(gate3D.x, gateHeight / 2, gate3D.z),
  )
}

function openGate(simulation: Play) {
  simulation.game.openedAt = gameTick(simulation)
  removeBody3D(simulation, 'gate-bars')
  // The way out is the loudest thing in the yard. Both statues come to look.
  makeNoise(simulation, at(8, 0, 0), 34, 'gate')
  playSound(simulation, 'gate', {
    position3D: at(gate3D.x, 1, gate3D.z),
    reach: { near: 8, far: 40 },
  })
}

export function takeSongs(simulation: Play) {
  const { game } = simulation
  if (game.caughtAt >= 0) return
  for (const song of game.songs) {
    if (song.taken || flatDistance(song.position3D, game.feet3D) > grasp) continue
    song.taken = true
    game.carried += 1
    game.pebbles += 1
    playSound(simulation, 'take', { position3D: song.position3D })
    if (game.carried === 3) wake(simulation, 'listener-2')
    if (game.carried === game.songs.length) openGate(simulation)
  }
}

export function finish(simulation: Play) {
  const { game } = simulation
  if (game.caughtAt >= 0) {
    if (gameTick(simulation) - game.caughtAt >= fall) lose(simulation)
    return
  }
  game.seconds = Math.floor(secondsFromTicks(gameTick(simulation)))
  if (game.openedAt >= 0 && game.feet3D.x > gate3D.x + 1.3) win(simulation)
}

/** Marks the first light, and the gate once it is open. The lights in between are found by ear. */
export function guide(simulation: Play) {
  const { game } = simulation
  if (game.carried === 0)
    hint(simulation, {
      label: 'songHint',
      at: { ...game.songs[0]!.position3D, y: 1.9 },
    })
  else if (game.openedAt >= 0) hint(simulation, { label: 'gateHint', at: { ...gate3D, y: 2 } })
}
