import { type SimulationView, type Vector3D, cosine, gameTick, secondsFromTicks, sine } from '@automataframework/core'
import type { PointLight } from '@automataframework/3d/vintage'
import { type Song, type Yard, at, songPlaces } from '../things.ts'

type Colour = readonly [number, number, number]
/** Linear light from a hex colour. */
function linear(hex: string): Colour {
  const channel = (from: number) => (parseInt(hex.slice(from, from + 2), 16) / 255) ** 2.2
  return [channel(1), channel(3), channel(5)]
}

/** Modern film is exposed for moonlight, and there a lamp needs far more lumens to read as strongly as in Vintage. */
const powerOf = (lumens: number) => ({
  retro: lumens / 1000,
  physical: lumens * 5,
})

const lamp = (id: string, position3D: Vector3D, lumens: number, range: number, colour: Colour): PointLight => ({
  id,
  position3D,
  lamp: 'exterior',
  range,
  colour,
  power: powerOf(lumens),
  axis3D: at(0, 0, 0),
  cone: { inner: 0, outer: 0 },
  shadow: false,
  reserved: [0, 0],
})

const warm: Colour = [1, 0.55, 0.2]
/** Lanterns on the walls. The bake holds only moonlight, so these are drawn live. */
export const lanternPlaces = [
  at(8.72, 2.2, -2.6),
  at(8.72, 2.2, 2.6),
  at(-8.72, 2.2, -1.4),
  at(-3, 2.2, 5.72),
  at(4, 2.2, 5.72),
  at(2, 2.4, -8.72),
  at(-5.2, 2.4, -8.72),
  at(-11.72, 2.4, -3),
]
/** The same list goes to both looks. Its entries are replaced on every frame. */
export const lamps: PointLight[] = [
  ...lanternPlaces.map((place, index) => lamp('lantern-' + index, place, 1100, 5.5, warm)),
  ...songPlaces.map(({ id, position3D, colour }) => lamp(id, position3D, 1500, 5, linear(colour))),
  // A faint light that keeps whoever you play readable far from every lantern.
  lamp('hero', at(0, 0, 0), 420, 3, linear('#ffd9c0')),
]
const firstSong = lanternPlaces.length

/** Where a song floats: over its place, or round the head of whoever holds it. */
export function songAt(simulation: SimulationView<Yard>, song: Song, index: number): Vector3D {
  const { feet3D } = simulation.game
  const time = secondsFromTicks(gameTick(simulation))
  const { x, y, z } = song.position3D
  if (!song.taken) return at(x, y + 1.15 + sine(time * 1.7 + index) * 0.09, z)
  const angle = time * 1.1 + (index * Math.PI * 2) / 5
  return at(
    feet3D.x + cosine(angle) * 0.62,
    feet3D.y + 1.75 + sine(time * 2 + index) * 0.06,
    feet3D.z + sine(angle) * 0.62,
  )
}

export function lightLamps(simulation: SimulationView<Yard>) {
  const { feet3D, player } = simulation.game
  const { x, z } = player.facing3D
  lamps[lamps.length - 1] = {
    ...lamps.at(-1)!,
    position3D: at(feet3D.x - x * 0.9, feet3D.y + 2.3, feet3D.z - z * 0.9),
  }
  for (const [index, song] of simulation.game.songs.entries()) {
    const old = lamps[firstSong + index]!
    const lumens = song.taken ? 420 : 1500
    lamps[firstSong + index] = {
      ...old,
      position3D: songAt(simulation, song, index),
      power: powerOf(lumens),
    }
  }
}
