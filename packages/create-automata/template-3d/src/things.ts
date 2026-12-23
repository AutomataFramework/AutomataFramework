import { placeOf3D, scene3D } from '@automataframework/3d'
import { type Simulation, shared, ticksPerSecond } from '@automataframework/core'

/** Places are in metres. The gold cube is the coin. A save keeps all of this. */
export const yard = shared('yard', {
  player: {
    position3D: { x: 0, y: 0, z: 0 },
    facing3D: { x: 0, y: 0, z: -1 },
    speed: 5 / ticksPerSecond,
    walked: 0,
  },
  coin: { position3D: { x: 0, y: 0, z: 0 } },
  reached: 0,
})

/** Where the player stood on the last tick. The camera and the stride work out the speed from it. */
export const previous = shared('previous', { x: 0, y: 0, z: 0 })

/** Where the coin goes, one after the other. Each is a thing in public/content/yard.json. */
export const coinPlaces = ['coin', 'coin-2', 'coin-3'] as const

/** The places come from the scene file. Move the coin in the file and it moves in the running game. */
export function placeThings(simulation: Simulation) {
  const { player } = simulation.shared(yard)
  Object.assign(player.position3D, placeOf3D(simulation.content(scene3D, 'yard'), 'player'))
  Object.assign(simulation.shared(previous), player.position3D)
  placeCoin(simulation)
}

export function placeCoin(simulation: Simulation) {
  const { coin, reached } = simulation.shared(yard)
  const place = coinPlaces[reached]
  if (place) Object.assign(coin.position3D, placeOf3D(simulation.content(scene3D, 'yard'), place))
}

/** Only when somebody edits the yard. Any other edit leaves the player where they stand. */
export function placeThingsAgain(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  if (ids.includes('yard')) placeThings(simulation)
}
