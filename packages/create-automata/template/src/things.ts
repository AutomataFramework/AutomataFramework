import { placeOf2D, scene2D } from '@automataframework/2d'
import { type Simulation, shared } from '@automataframework/core'

/** The white square is the player and the yellow one is the coin. A save keeps all of this. */
export const yard = shared('yard', {
  player: { x: 0, y: 0, speed: 3 },
  coin: { x: 0, y: 0 },
  reached: 0,
})

/** Where the coin goes, one after the other. Each is a thing in public/content/yard.json. */
export const coinPlaces = ['coin', 'coin-2', 'coin-3'] as const

/** The places come from the scene file. Move the coin in the file and it moves in the running game. */
export function placeThings(simulation: Simulation) {
  const { player } = simulation.shared(yard)
  Object.assign(player, placeOf2D(simulation.content(scene2D, 'yard'), 'player'))
  placeCoin(simulation)
}

export function placeCoin(simulation: Simulation) {
  const { coin, reached } = simulation.shared(yard)
  const place = coinPlaces[reached]
  if (place) Object.assign(coin, placeOf2D(simulation.content(scene2D, 'yard'), place))
}

/** Only when somebody edits the yard. Any other edit leaves the player where they stand. */
export function placeThingsAgain(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  if (ids.includes('yard')) placeThings(simulation)
}
