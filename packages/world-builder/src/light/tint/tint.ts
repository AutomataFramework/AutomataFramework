import type { Vector3D } from '@automataframework/core'
import type { LinearColour, Material } from '@automataframework/3d/scene'

export type Filters = Readonly<Record<string, LinearColour>>
export type Crossing = { position3D: Vector3D; normal: Vector3D; distance: number; filter?: LinearColour | undefined }

// Match the stock glass finish when a plan has no material file for it.
export function filters(materials: Readonly<Record<string, Material>> = {}) {
  const result: Record<string, LinearColour> = Object.create(null)
  for (const name of [...new Set(['glass', ...Object.keys(materials)])].toSorted()) {
    const file = materials[name]
    if (!file) {
      if (name === 'glass') result[name] = [0.39 * 0.78, 0.61 * 0.78, 0.7 * 0.78]
      continue
    }
    const share = 1 - file.opacity
    if (share <= 0) continue
    const channel = (offset: number) => Number.parseInt(file.colour.slice(offset, offset + 2), 16) / 255
    const [red, green, blue] = file.linearColour ?? [channel(1), channel(3), channel(5)]
    result[name] = [red * share, green * share, blue * share]
  }
  return result
}

export function transmission(closest: (origin: Vector3D, ray: Vector3D, into: Crossing, limit: number) => boolean) {
  const hit: Crossing = { position3D: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 0 }, distance: 0 }
  const output: [number, number, number] = [0, 0, 0]
  return (origin: Vector3D, ray: Vector3D, limit: number, colour: LinearColour, throughGlassOnly: boolean) => {
    let light = colour
    while (closest(origin, ray, hit, limit)) {
      if (!hit.filter) return
      output[0] = light[0] * hit.filter[0]
      output[1] = light[1] * hit.filter[1]
      output[2] = light[2] * hit.filter[2]
      light = output
      origin = hit.position3D
      limit -= hit.distance
    }
    if (!throughGlassOnly || light === output) return light
  }
}
