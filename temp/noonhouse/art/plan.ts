// Draws the building for `automata environment build`. Every 2D point is [x, z] with north at -z.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Opening, SectorsPlan } from '@automataframework/3d/scene'
import { type Room, court, dome, doorHeight, doorways, hall, heights, niches } from '../src/rules/plan.ts'

type Point = [number, number]
type Sector = SectorsPlan['sectors'][number]
type Surfaces = Sector['surfaces']

/** Outer loops run counterclockwise. */
const box = ({ west, north, east, south }: Room): Point[] => [
  [west, north],
  [east, north],
  [east, south],
  [west, south],
]
const millimetres = (value: number) => Math.round(value * 1000) / 1000
const corner = dome.apothem / Math.cos(Math.PI / 8)
const octagon = Array.from({ length: 8 }, (_, index): Point => {
  const angle = ((index + 0.5) * Math.PI) / 4
  return [millimetres(dome.x + Math.cos(angle) * corner), millimetres(dome.z + Math.sin(angle) * corner)]
})

const indoors: Surfaces = {
  floor: { material: 'slate' },
  ceiling: { material: 'plaster' },
  walls: { material: 'plaster' },
}
const passage: Surfaces = {
  floor: { material: 'stone' },
  ceiling: { material: 'stone' },
  walls: { material: 'stone' },
}

function sector(id: string, loop2D: Point[], ceiling: number, rest: Partial<Sector> = {}): Sector {
  return {
    id,
    region: 'house',
    use: 'interior',
    walkable: true,
    loop2D,
    floor: 0,
    ceiling,
    surfaces: indoors,
    ...rest,
  }
}
const across = (id: string, from: string, to: string, z: number, { west, east }: Room): Opening => ({
  id,
  from,
  to,
  kind: 'open',
  a2D: [west, z],
  b2D: [east, z],
  height: doorHeight,
})
const window = (z: number): Opening => ({
  id: 'window-' + (z < 0 ? 'north' : 'south'),
  from: 'hall',
  to: 'terrace',
  kind: 'window',
  a2D: [hall.west, z],
  b2D: [hall.west, z + 1.1],
  sill: 1.9,
  height: 1.8,
})

export const plan: Omit<SectorsPlan, 'uid'> = {
  format: 1,
  id: 'house',
  kind: 'sectors3D',
  seed: 12,
  start: 'hall',
  reach: ['court', 'dome', 'court-niche', 'dome-niche'],
  sectors: [
    sector('hall', box(hall), heights.hall),
    sector('terrace', box({ west: -9, east: hall.west, north: -4, south: 4 }), heights.court, {
      use: 'outside',
      walkable: false,
      surfaces: {
        floor: { material: 'stone' },
        walls: { material: 'plaster' },
      },
    }),
    sector('court-door', box(doorways.court), doorHeight, {
      surfaces: passage,
    }),
    sector('court', box(court), heights.court, {
      use: 'outside',
      surfaces: {
        floor: { material: 'stone' },
        walls: { material: 'plaster' },
      },
    }),
    sector('court-niche', box(niches.court), heights.niche, {
      surfaces: passage,
    }),
    sector('dome-door', box(doorways.dome), doorHeight, { surfaces: passage }),
    sector('dome', octagon, heights.dome, {
      surfaces: { ...indoors, walls: { material: 'stucco' } },
    }),
    sector('dome-niche', box(niches.dome), heights.niche, {
      surfaces: passage,
    }),
  ],
  openings: [
    window(-2.9),
    window(2.1),
    across('hall-court', 'hall', 'court-door', doorways.court.south, doorways.court),
    across('court-hall', 'court-door', 'court', doorways.court.north, doorways.court),
    across('court-dome', 'court', 'dome-door', doorways.dome.south, doorways.dome),
    across('dome-court', 'dome-door', 'dome', doorways.dome.north, doorways.dome),
    ...(['court', 'dome'] as const).map((room): Opening => {
      const { north, south, east, west } = niches[room]
      const x = room === 'court' ? east : west
      return {
        id: room + '-niche-way',
        from: room,
        to: room + '-niche',
        kind: 'open',
        a2D: [x, north],
        b2D: [x, south],
        height: 2.3,
      }
    }),
  ],
  stations: [
    {
      id: 'hall',
      position3D: [0.5, 1.6, 3.4],
      lookAt3D: [0.5, 1.4, -4],
      lens: 24,
    },
    {
      id: 'court',
      position3D: [1.5, 1.6, -5],
      lookAt3D: [-1, 1.4, -12],
      lens: 24,
    },
    {
      id: 'dome',
      position3D: [-1.5, 1.6, -13.4],
      lookAt3D: [-1.5, 2, -20],
      lens: 22,
    },
  ],
}

if (import.meta.main)
  writeFileSync(
    join(import.meta.dirname, '../public/content/house.json'),
    JSON.stringify({ ...plan, uid: 'uid://9spmvss1a3gbj' }, null, 2) + '\n',
  )
