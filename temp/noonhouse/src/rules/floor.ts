import type { Vector3D } from '@automataframework/core'
import { type Room, cell, court, dome, doorways, hall, niches, rail } from './plan.ts'

/** Anything put down keeps this far from a wall. */
const margin = 0.38
const inside = ({ west, east, north, south }: Room, { x, z }: Vector3D, gap: number) =>
  x > west + gap && x < east - gap && z > north + gap && z < south - gap

function inDome({ x, z }: Vector3D, gap: number) {
  const across = Math.abs(x - dome.x)
  const along = Math.abs(z - dome.z)
  const most = dome.apothem - gap
  return across < most && along < most && (across + along) * Math.SQRT1_2 < most
}

const nearRail = ({ x, z }: Vector3D) => Math.abs(z - rail.z) < 0.45 && x > rail.west - 0.45 && x < rail.east + 0.45

/** The nearest point of the floor grid. */
export const snap = ({ x, z }: Vector3D): Vector3D => ({
  x: Math.round(x / cell) * cell,
  y: 0,
  z: Math.round(z / cell) * cell,
})

/** Says whether a thing can stand here. Doorways stay clear, and so does the rail. */
export const standable = (place: Vector3D) =>
  (inside(hall, place, margin) ||
    inside(court, place, margin) ||
    inDome(place, margin) ||
    inside(niches.court, place, margin) ||
    inside(niches.dome, place, margin)) &&
  !nearRail(place)

/** Which room a place belongs to. A doorway belongs to the room before it. */
export function roomAt(place: Vector3D): 'hall' | 'court' | 'dome' {
  if (place.z > doorways.court.north) return 'hall'
  return place.z > doorways.dome.north ? 'court' : 'dome'
}
