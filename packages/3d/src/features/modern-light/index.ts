import { clamp, cosine, seededRandom, type Vector3D } from '@automataframework/core'
import { areaAt3D } from '../light-areas/areas.ts'

type Lighting = Parameters<typeof areaAt3D>[0]
type Lamp = Lighting['lamps'][number]

export function lampsFor3D(
  lighting: Lighting,
  area: Lighting['areas'][number],
  position3D: Vector3D,
  reach: number,
  most: number,
) {
  const candidates = []
  if (area.lighting.mode === 'modern')
    for (const source of lighting.lamps) {
      const { lamp, position3D: place } = source
      const squared = (place.x - position3D.x) ** 2 + (place.y - position3D.y) ** 2 + (place.z - position3D.z) ** 2
      if (source.on && squared <= (lamp.radius + reach) ** 2 && areaAt3D(lighting, place)?.path === area.path)
        candidates.push({ source, score: lamp.strength / (1 + squared) })
    }
  return candidates
    .toSorted(
      (left, right) =>
        right.score - left.score ||
        (left.source.path < right.source.path ? -1 : left.source.path === right.source.path ? 0 : 1),
    )
    .slice(0, clamp(most, 0, 4))
    .map(({ source }) => source)
}

export function flicker3D({ lamp, path }: Lamp, tick: number, motion: number) {
  if (motion || !lamp.flicker) return 1
  let seed = 0
  for (let index = 0; index < path.length; index++) seed = Math.imul(seed, 31) + path.charCodeAt(index)
  return 1 - lamp.flicker * seededRandom(seed + Math.floor(tick / 6))()
}
export function lampValues3D(sources: Lamp[], tick: number, motion: number) {
  const values = new Float32Array(48)
  for (const [index, source] of sources.entries()) {
    const { position3D, direction3D, lamp } = source
    const { red, green, blue } = lamp.color
    values.set(
      [
        position3D.x,
        position3D.y,
        position3D.z,
        lamp.radius,
        red,
        green,
        blue,
        lamp.strength * flicker3D(source, tick, motion),
        direction3D.x,
        direction3D.y,
        direction3D.z,
        lamp.kind === 'spot' ? cosine((lamp.cone * Math.PI) / 180) : -2,
      ],
      index * 12,
    )
  }
  return values
}
