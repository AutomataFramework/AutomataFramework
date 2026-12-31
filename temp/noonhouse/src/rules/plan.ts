// Every measurement the building, the rules and the pictures share. Metres, y up, north at -z.
import type { Vector3D } from '@automataframework/core'

export const at = (x: number, y: number, z: number): Vector3D => ({ x, y, z })

/** Things stand on the points of this floor grid. */
export const cell = 0.5
/** The beam always travels at this height, just under a person's eyes. */
export const beamHeight = 1.2

export type Room = { west: number; east: number; north: number; south: number }
export const hall: Room = { west: -4, east: 4, north: -4, south: 4 }
export const court: Room = { west: -4.5, east: 5.5, north: -12.5, south: -4.5 }
export const dome = { x: -1.5, z: -18, apothem: 5 }
export const niches = {
  court: { west: -6.7, east: -4.5, north: -8.75, south: -7.25 },
  dome: { west: 3.5, east: 5.7, north: -18.75, south: -17.25 },
}
export const doorways = {
  court: { west: 0.7, east: 2.3, north: -4.5, south: -4 },
  dome: { west: -2.3, east: -0.7, north: -13, south: -12.5 },
}
export const doorHeight = 2.6
export const heights = { hall: 4.4, court: 5.4, dome: 7.4, niche: 2.6 }

/** Where the sun enters, and the way it travels. */
export const slit = at(hall.west + 0.12, beamHeight, 1)
export const start = at(0.5, 0, 3)

export type Kind = 'mirror' | 'stone' | 'prism'
/** What can be carried, and where it waits. A mirror's `turn` counts steps of 22.5 degrees. */
export const things = [
  { id: 'mirror-hall', kind: 'mirror', position3D: at(-1.5, 0, -1.5), turn: 0 },
  { id: 'mirror-court', kind: 'mirror', position3D: at(-5.5, 0, -8), turn: 4 },
  { id: 'mirror-dome', kind: 'mirror', position3D: at(-4.5, 0, -16), turn: 1 },
  { id: 'stone', kind: 'stone', position3D: at(3.5, 0, -7), turn: 0 },
  { id: 'prism', kind: 'prism', position3D: at(4.5, 0, -18), turn: 0 },
] as const satisfies readonly {
  id: string
  kind: Kind
  position3D: Vector3D
  turn: number
}[]

/** The cart keeps its mirror at one angle and rolls along x. */
export const rail = { z: -10.5, west: -3, east: 0, turn: 6 }

/** A plate in the floor that lifts the gate of a niche. */
export const plates = [
  { id: 'court', position3D: at(-2.5, 0, -7), gate: at(-4.62, 0, -8) },
  { id: 'dome', position3D: at(1.5, 0, -15.5), gate: at(3.62, 0, -18) },
] as const

/** Light opens these for good. `heading` is the way the beam has to travel, in steps of 45 degrees from east to south. */
export const doors = [
  { id: 'court', x: 1.5, z: -4.25, heading: 6 },
  { id: 'dome', x: -1.5, z: -12.75, heading: 6 },
] as const

const slant = dome.apothem * Math.SQRT1_2
/** The two flowers that wake the great dial. */
export const flowers = [
  {
    id: 'west',
    position3D: at(dome.x - dome.apothem, beamHeight, -19.5),
    heading: 4,
  },
  {
    id: 'north-east',
    position3D: at(dome.x + slant, beamHeight, dome.z - slant),
    heading: 7,
  },
] as const
