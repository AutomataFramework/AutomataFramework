import { type Vector3D, clamp, secondsFromTicks } from '@automataframework/core'
import type { PointLight } from '@automataframework/3d/vintage'
import { at, beamHeight, dome, flowers } from '../rules/plan.ts'
import { headingOf } from '../rules/beam.ts'
import type { PlayView } from '../rules/state.ts'

type Colour = readonly [number, number, number]
const honey: Colour = [1, 0.68, 0.32]

const lamp = (id: string, position3D: Vector3D, lumens: number, range: number, colour = honey): PointLight => ({
  id,
  position3D,
  lamp: 'interior',
  range,
  colour,
  power: { retro: lumens / 1000, physical: lumens },
  axis3D: at(0, 0, 0),
  cone: { inner: 0, outer: 0 },
  shadow: false,
  reserved: [0, 0],
})

/** How far the last minute of noon has come, from 0 to 1. */
export function noonShare({ game, state }: PlayView, from: number, to: number) {
  if (game.noonAt < 0) return 0
  const seconds = secondsFromTicks(state.tick - game.noonAt)
  return clamp((seconds - from) / (to - from))
}

/** The look keeps this list. It is filled again for every frame. */
export const lamps: PointLight[] = []

/**
 * Lower picture settings only keep the nearest lamps, so each room lights its own part of the ray and no more. The door
 * to the next room is still near enough to count.
 */
export function lightLamps(simulation: PlayView) {
  const { game } = simulation
  lamps.length = 0
  const near = ({ from3D, to3D }: (typeof game.rays)[number]) =>
    Math.min(...[from3D, to3D].map(({ z }) => Math.abs(z - game.feet3D.z))) < 7
  for (const [index, ray] of game.rays.entries()) {
    if (!near(ray)) continue
    const { from3D, to3D, heading } = ray
    const ahead = headingOf(heading)
    const back = Math.min(0.35, Math.abs(to3D.x - from3D.x) + Math.abs(to3D.z - from3D.z))
    lamps.push(lamp('end-' + index, at(to3D.x - ahead.x * back, beamHeight, to3D.z - ahead.z * back), 1400, 4.5))
    lamps.push(lamp('leg-' + index, at((from3D.x + to3D.x) / 2, beamHeight + 0.1, (from3D.z + to3D.z) / 2), 420, 4))
  }
  for (const [index, { lit }] of game.flowers.entries()) {
    const { position3D, heading } = flowers[index]!
    const ahead = headingOf(heading)
    if (lit)
      lamps.push(
        lamp(
          'flower-' + index,
          at(position3D.x - ahead.x * 0.5, beamHeight, position3D.z - ahead.z * 0.5),
          lit * 45,
          6,
        ),
      )
  }
  // A little light under the closed roof, so that the dome is dim and never black.
  lamps.push(lamp('dome-low', at(dome.x, 2.6, dome.z), 500, 9, [0.55, 0.65, 1]))
  const noon = noonShare(simulation, 2.2, 5)
  if (noon > 0) {
    lamps.push({
      ...lamp('noon', at(dome.x, 6.9, dome.z), 260000 * noon, 14, [1, 0.86, 0.62]),
      axis3D: at(0, -1, 0),
      cone: { inner: 0.55, outer: 1.1 },
      shadow: true,
    })
    lamps.push(lamp('noon-fill', at(dome.x, 3.2, dome.z), 52000 * noon, 13, [1, 0.8, 0.52]))
  }
}
