// Draws the courtyard from a few measurements. Metres, y up, and every 2D point is [x, z] with north at -z.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Opening, SectorsPlan } from '@automataframework/3d/scene'

type Point = [number, number]
type Sector = SectorsPlan['sectors'][number]

/** Outer loops run counterclockwise. */
const box = (west: number, north: number, east: number, south: number): Point[] => [
  [west, north],
  [east, north],
  [east, south],
  [west, south],
]
const centimetres = (value: number) => Math.round(value * 100) / 100
const octagon = (radius: number): Point[] =>
  Array.from({ length: 8 }, (_, index) => {
    const angle = ((index + 0.5) * Math.PI) / 4
    return [centimetres(Math.cos(angle) * radius), centimetres(Math.sin(angle) * radius)]
  })

const open = 5
/** Low things you walk round. Each is a hole in the court with a raised floor in it, too high for a body to step on. */
const raised: {
  id: string
  loop2D: Point[]
  floor: number
  material: string
  walls: string
}[] = [
  {
    id: 'fountain',
    loop2D: octagon(1.7),
    floor: 0.7,
    material: 'slate',
    walls: 'stone',
  },
  {
    id: 'bed-west',
    loop2D: box(-6.6, 2.4, -3.4, 3.7),
    floor: 0.7,
    material: 'slate',
    walls: 'stone',
  },
  {
    id: 'bed-east',
    loop2D: box(3.4, 2.4, 6.6, 3.7),
    floor: 0.7,
    material: 'slate',
    walls: 'stone',
  },
]
const pillars = [box(-5, -3.2, -4.2, -2.4), box(4.2, -3.2, 5, -2.4)]

function sector(id: string, loop2D: Point[], floor: number, ceiling: number, rest: Partial<Sector>): Sector {
  return {
    id,
    region: 'yard',
    use: 'roofed',
    walkable: true,
    loop2D,
    floor,
    ceiling,
    surfaces: {
      floor: { material: 'wood' },
      ceiling: { material: 'wood' },
      walls: { material: 'plaster' },
    },
    ...rest,
  }
}

const rims: Opening[] = raised.flatMap(({ id, loop2D, floor }) =>
  loop2D.map((a2D, index) => ({
    id: `${id}-rim-${index}`,
    from: 'court',
    to: id,
    kind: 'open' as const,
    a2D,
    b2D: loop2D[(index + 1) % loop2D.length]!,
    height: open - floor,
  })),
)
const arches: Opening[] = Array.from({ length: 5 }, (_, index) => {
  const west = centimetres(-8.6 + index * 3.6)
  return {
    id: `arch-${index}`,
    from: 'court',
    to: 'cloister',
    kind: 'step' as const,
    a2D: [west, -6],
    b2D: [centimetres(west + 2.8), -6],
    height: 2.4,
  }
})

export const plan: Omit<SectorsPlan, 'uid'> = {
  format: 1,
  id: 'yard',
  kind: 'sectors3D',
  seed: 4,
  navigationMesh: true,
  start: 'court',
  reach: ['cloister', 'store', 'gateway'],
  sectors: [
    sector('court', box(-9, -6, 9, 6), 0, open, {
      use: 'outside',
      holes2D: [...raised.map(({ loop2D }) => loop2D), ...pillars].map((loop) => loop.toReversed()),
      surfaces: { floor: { material: 'cobble' }, walls: { material: 'brick' } },
    }),
    ...raised.map(({ id, loop2D, floor, material, walls }) =>
      sector(id, loop2D, floor, open, {
        use: 'outside',
        walkable: false,
        surfaces: { floor: { material }, walls: { material: walls } },
      }),
    ),
    sector('cloister', box(-9, -9, 9, -6), 0.3, 3.1, {}),
    sector('store', box(-12, -9, -9, 3), 0.3, 3.1, {}),
    sector('gateway', box(9, -1.2, 11.6, 1.2), 0, 3, {
      surfaces: {
        floor: { material: 'cobble' },
        ceiling: { material: 'stone' },
        walls: { material: 'stone' },
      },
    }),
  ],
  openings: [
    ...rims,
    ...arches,
    {
      id: 'store-north',
      from: 'cloister',
      to: 'store',
      kind: 'open',
      a2D: [-9, -8.4],
      b2D: [-9, -6.6],
      height: 2.3,
    },
    {
      id: 'store-door',
      from: 'court',
      to: 'store',
      kind: 'step',
      a2D: [-9, 0.4],
      b2D: [-9, 2.2],
      height: 2.3,
    },
    {
      id: 'gate',
      from: 'court',
      to: 'gateway',
      kind: 'open',
      a2D: [9, -1],
      b2D: [9, 1],
      height: 2.6,
    },
  ],
  anatomy: [0, 2].flatMap((edge) => [{ id: `cornice-${edge}`, kit: 'cornice', on: `edge:court/${edge}` }]),
  stations: [
    {
      id: 'from-south',
      position3D: [0, 6.5, 13],
      lookAt3D: [0, 0.5, -1],
      lens: 28,
    },
    {
      id: 'from-gate',
      position3D: [8.2, 2.6, 5.2],
      lookAt3D: [-4, 0.6, -3],
      lens: 24,
    },
    {
      id: 'cloister',
      position3D: [7.5, 1.9, -7.5],
      lookAt3D: [-6, 1, -7.2],
      lens: 24,
    },
  ],
}

if (import.meta.main)
  writeFileSync(
    join(import.meta.dirname, '../public/content/yard.json'),
    JSON.stringify({ ...plan, uid: 'uid://4n46gdcojsipf' }, null, 2) + '\n',
  )
