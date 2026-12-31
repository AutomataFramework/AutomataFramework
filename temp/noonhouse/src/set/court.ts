import { facing } from '../build/mesh.ts'
import { box, lathe, move, tube } from '../build/shape.ts'
import { at, court, doorways, heights, niches, plates, rail } from '../rules/plan.ts'
import { type Collection, above, archivolt, column, cornice, doorway, moulding, nicheWay, plinth } from './parts.ts'
import { bed, ivy, pottedTree } from './plants.ts'

/** A low round basin with still water. */
function basin(set: Collection, x: number, z: number) {
  const place = at(x, 0, z)
  set.add(
    'limestone',
    move(
      lathe(
        [
          [0.86, 0],
          [0.88, 0.05],
          [0.8, 0.1],
          [0.78, 0.32],
          [0.88, 0.38],
          [0.9, 0.46],
          [0.86, 0.5],
          [0.72, 0.5],
          [0.69, 0.46],
          [0.68, 0.3],
        ],
        48,
        35,
      ),
      place,
    ),
    'basin',
  )
  set.add(
    'pool',
    move(
      lathe(
        [
          [0.7, 0.42],
          [0, 0.42],
        ],
        48,
      ),
      place,
    ),
    'basin',
  )
  set.add(
    'gilt',
    move(
      lathe(
        [
          [0.05, 0.4],
          [0.05, 0.6],
          [0.09, 0.66],
          [0.05, 0.72],
          [0.03, 0.78],
          [0, 0.8],
        ],
        20,
      ),
      place,
    ),
    'basin',
  )
}

function track(set: Collection) {
  const long = rail.east - rail.west + 1.1
  const middle = (rail.west + rail.east) / 2
  for (const side of [-1, 1])
    set.add('bronze', move(box(long, 0.05, 0.05, 0.008), at(middle, 0.045, rail.z + side * 0.24)), 'rail')
  for (let x = rail.west - 0.5; x <= rail.east + 0.5; x += 0.25)
    set.add('walnut', move(box(0.11, 0.03, 0.72, 0.006), at(x, 0.014, rail.z)), 'rail')
  for (const end of [rail.west - 0.56, rail.east + 0.56])
    set.add('blackened', move(box(0.08, 0.2, 0.62, 0.012), at(end, 0.1, rail.z)), 'rail')
}

export function furnishCourt(set: Collection) {
  const { west, east, north, south } = court
  const top = heights.court
  const [entry, exit, side] = [doorways.court, doorways.dome, niches.court]
  const walls = [
    [at(west, 0, north), at(exit.west - 0.24, 0, north)],
    [at(exit.east + 0.24, 0, north), at(east, 0, north)],
    [at(east, 0, north), at(east, 0, south)],
    [at(west, 0, south), at(entry.west - 0.24, 0, south)],
    [at(entry.east + 0.24, 0, south), at(east, 0, south)],
    [at(west, 0, north), at(west, 0, side.north - 0.2)],
    [at(west, 0, side.south + 0.2), at(west, 0, south)],
  ] as const
  for (const [index, [from, to]] of walls.entries())
    set.add('limestone', moulding(from, to, plinth), 'court-plinth' + index)
  const corners = [at(west, top, north), at(east, top, north), at(east, top, south), at(west, top, south)]
  for (const [index, from] of corners.entries())
    set.add('limestone', moulding(from, corners[(index + 1) % 4]!, cornice), 'court-cornice' + index)
  // Columns and blind arches on the long east wall.
  for (const z of [-11.7, -9.3, -6.9])
    set.add('limestone', move(column(2.7, 0.15), at(east - 0.18, 0, z)), 'court-column' + z)
  for (const z of [-10.5, -8.1])
    set.add(
      'limestone',
      move(above(archivolt(0.98, 2.7, 0.2, 0.22), 2.65), at(east - 0.05, 0, z), facing(90)),
      'court-arch' + z,
    )
  doorway(set, (exit.west + exit.east) / 2, exit.north, exit.south)
  nicheWay(set, west, (side.north + side.south) / 2, 1)
  track(set)
  basin(set, 4, -9.4)
  bed(set, 2.6, 5.4, -12.4, -11.7, 5)
  bed(set, -4.4, -3.7, -6.4, -4.7, 8)
  pottedTree(set, at(4.75, 0, -5.4), 3)
  pottedTree(set, at(-3.9, 0, -11.9), 4, 2.1)
  ivy(set, at(west, top - 0.25, north), at(east, top - 0.25, north), at(0, 0, 1), 2.1, 2)
  ivy(set, at(west, top - 0.25, south), at(west, top - 0.25, north), at(1, 0, 0), 2.6, 6)
  ivy(set, at(east, top - 0.25, north), at(east, top - 0.25, south), at(-1, 0, 0), 1.3, 9)
  furnishPlate(set, 0)
}

/** The bronze frame round a plate, and the channel that runs from it to its gate. */
export function furnishPlate(set: Collection, index: 0 | 1) {
  const { position3D, gate } = plates[index]
  const near = 'plate' + index
  for (const [w, d, x, z] of [
    [0.98, 0.07, 0, 0.455],
    [0.98, 0.07, 0, -0.455],
    [0.07, 0.98, 0.455, 0],
    [0.07, 0.98, -0.455, 0],
  ] as const)
    set.add('bronze', move(box(w, 0.05, d, 0.008), at(position3D.x + x, 0.018, position3D.z + z)), near)
  const elbow = at(gate.x, 0.012, position3D.z)
  const out = Math.sign(gate.x - position3D.x)
  const reach = gate.x - out * 0.14
  set.add(
    'gilt',
    tube(
      [at(position3D.x + out * 0.49, 0.012, position3D.z), at(reach, 0.012, elbow.z), at(reach, 0.012, gate.z)],
      0.014,
      8,
    ),
    near,
  )
}
