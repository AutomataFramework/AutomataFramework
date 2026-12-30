import { type Vector2D, gameTick, randomInteger, randomPick } from '@automataframework/core'
import { type Floe, type Play, Moments, across, edge, ice, middle, tile, water } from './state.ts'

const centreOf = (index: number): Vector2D => ({
  x: edge + ((index % across) + 0.5) * tile,
  y: edge + (Math.floor(index / across) + 0.5) * tile,
})
const awayFromMiddle = (index: number) => {
  const { x, y } = centreOf(index)
  return (x - middle.x) ** 2 + (y - middle.y) ** 2
}

export const newTiles = () =>
  Array.from({ length: across * across }, (_, index) => (awayFromMiddle(index) <= (4.4 * tile) ** 2 ? ice : water))

export function tileAt({ tiles }: Pick<Floe, 'tiles'>, { x, y }: Vector2D) {
  const column = Math.floor((x - edge) / tile)
  const row = Math.floor((y - edge) / tile)
  if (column < 0 || row < 0 || column >= across || row >= across) return water
  return tiles[row * across + column]!
}

export const wholeTiles = ({ tiles }: Pick<Floe, 'tiles'>) => [...tiles.keys()].filter((index) => tiles[index] === ice)

const warning = 75
/** Ice cracks from the outside in, faster as the round goes on, and sinks a little after. */
export function meltIce(simulation: Play) {
  const { game } = simulation
  if (game.held || game.phase !== 'fight') return
  const now = gameTick(simulation)
  for (const [index, due] of game.tiles.entries()) {
    if (due <= ice || now < due) continue
    game.tiles[index] = water
    simulation.trigger(Moments.sink, { position2D: centreOf(index) })
  }
  if (now < game.crackAt) return
  const whole = wholeTiles(game)
  if (whole.length <= 5) return
  // The furthest out of three, so the middle lasts longest.
  const picks = [
    randomPick(simulation.state, whole)!,
    randomPick(simulation.state, whole)!,
    randomPick(simulation.state, whole)!,
  ]
  const [index] = picks.toSorted((a, b) => awayFromMiddle(b) - awayFromMiddle(a))
  game.tiles[index!] = now + warning
  game.crackAt = now + Math.max(14, Math.round(whole.length * 0.6))
  simulation.trigger(Moments.crack, { position2D: centreOf(index!) })
}

/** A fish pops up through the ice now and then. */
export function bringFish(simulation: Play) {
  const { game } = simulation
  if (game.held || game.phase !== 'fight' || game.fish) return
  const now = gameTick(simulation)
  if (now < game.fishAt) return
  const index = randomPick(simulation.state, wholeTiles(game))
  if (index !== undefined) game.fish = centreOf(index)
  game.fishAt = now + randomInteger(simulation.state, 200, 320)
}
