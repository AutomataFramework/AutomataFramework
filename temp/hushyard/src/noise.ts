import { gameTick, type Vector3D } from '@automataframework/core'
import { flatDistance, fountain3D, type NoiseKind, type Play } from './things.ts'

const splash = 3.4
const lasts = 45

/** How far a sound carries, in metres. Falling water hides half of it. */
export const carries = (position3D: Vector3D, loudness: number) =>
  flatDistance(position3D, fountain3D) < splash ? loudness / 2 : loudness

export function makeNoise(simulation: Play, position3D: Vector3D, loudness: number, kind: NoiseKind) {
  simulation.game.noises.push({
    position3D: { ...position3D },
    loudness: carries(position3D, loudness),
    kind,
    tick: gameTick(simulation),
  })
}

export function forgetNoises(simulation: Play) {
  const { game } = simulation
  game.noises = game.noises.filter(({ tick }) => gameTick(simulation) - tick < lasts)
}
