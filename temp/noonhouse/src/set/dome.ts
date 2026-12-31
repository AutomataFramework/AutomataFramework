import { facing, spin, turns } from '../build/mesh.ts'
import { lathe, move, ring, slab, tube } from '../build/shape.ts'
import { at, dome, doorways, flowers, niches } from '../rules/plan.ts'
import { type Collection, archivolt, column, cornice, dado, medallion, moulding, nicheWay } from './parts.ts'
import { furnishPlate } from './court.ts'
import { chance } from './plants.ts'

/** Where the wall ends and the bowl of the dome begins. */
const spring = 4.1
export const oculus = { radius: 1.25, y: 7.05 }
const bowl = 4.95
const corner = dome.apothem / Math.cos(Math.PI / 8)
const point = (index: number, radius = corner, y = 0) => {
  const angle = ((index + 0.5) * Math.PI) / 4
  return at(dome.x + Math.cos(angle) * radius, y, dome.z + Math.sin(angle) * radius)
}
/** The inside of the bowl at a share of the way up, as [radius, height]. */
function curve(share: number): readonly [number, number] {
  const last = Math.acos(oculus.radius / bowl)
  const angle = share * last
  return [Math.cos(angle) * bowl, spring + 0.12 + (Math.sin(angle) / Math.sin(last)) * (oculus.y - spring - 0.12)]
}

function sky(set: Collection) {
  const rows = Array.from({ length: 15 }, (_, index) => curve(index / 14))
  const centre = at(dome.x, 0, dome.z)
  // Listed from the top down, so the face looks inward.
  for (let slice = 0; slice < 8; slice += 1)
    set.add('night', move(lathe(rows.toReversed(), 64, 60, slice * 8, slice * 8 + 8), centre), 'sky' + slice)
  for (let rib = 0; rib < 8; rib += 1) {
    const angle = ((rib + 0.5) * Math.PI) / 4
    const path = rows.map(([r, y]) =>
      at(dome.x + Math.cos(angle) * (r - 0.03), y, dome.z + Math.sin(angle) * (r - 0.03)),
    )
    set.add('gilt', tube(path, 0.045, 8), 'rib' + rib)
  }
  const flatRing = spin(at(1, 0, 0), 90)
  set.add('gilt', move(ring(oculus.radius, 0.1, 64, 12), at(dome.x, oculus.y, dome.z), flatRing), 'oculus')
  set.add(
    'daylight',
    move(
      lathe(
        [
          [0, 0],
          [oculus.radius + 0.1, 0],
        ],
        48,
      ),
      at(dome.x, oculus.y + 0.2, dome.z),
    ),
    'noon-sky',
  )
  for (const share of [0.36, 0.68]) {
    const [r, y] = curve(share)
    set.add('gilt', move(ring(r - 0.02, 0.022, 72, 8), at(dome.x, y, dome.z), flatRing), 'hoop' + share)
  }
  const next = chance(21)
  for (let star = 0; star < 120; star += 1) {
    const [share, angle] = [0.05 + next() * 0.9, next() * Math.PI * 2]
    const [r, y] = curve(share)
    const [, higher] = curve(share + 0.02)
    const size = 0.022 + next() ** 3 * 0.06
    const outline = Array.from({ length: 8 }, (_, index) => {
      const turn = (index * Math.PI) / 4
      const long = index % 2 ? size * 0.32 : size
      return [Math.cos(turn) * long, Math.sin(turn) * long] as const
    })
    // Lean each star with the curve of the bowl.
    const lean = 90 - (Math.atan2(higher - y, r - curve(share + 0.02)[0]) * 180) / Math.PI
    const turn = turns(facing(-90 - (angle * 180) / Math.PI), spin(at(1, 0, 0), lean))
    set.add(
      'star',
      move(
        slab(outline, 0.008),
        at(dome.x + Math.cos(angle) * (r - 0.03), y, dome.z + Math.sin(angle) * (r - 0.03)),
        turn,
      ),
      'stars' + Math.floor((angle / Math.PI) * 4),
    )
  }
}

/** Rings of marble and brass round the middle of the floor. */
function floor(set: Collection) {
  const centre = at(dome.x, 0, dome.z)
  const disc = (material: string, inner: number, outer: number, y: number) => {
    for (let slice = 0; slice < 8; slice += 1)
      set.add(
        material,
        move(
          lathe(
            [
              [outer, y],
              [inner, y],
            ],
            64,
            40,
            slice * 8,
            slice * 8 + 8,
          ),
          centre,
        ),
        'floor' + slice,
      )
  }
  disc('marble', 2.6, 5.45, 0.008)
  disc('verdigris', 1.95, 2.6, 0.01)
  disc('marble', 0.5, 1.95, 0.012)
  disc('verdigris', 0, 0.5, 0.014)
  const flatRing = spin(at(1, 0, 0), 90)
  for (const radius of [0.5, 1.95, 2.6])
    set.add('gilt', move(ring(radius, 0.014, 80, 6), at(dome.x, 0.006, dome.z), flatRing), 'inlay')
  for (let ray = 0; ray < 16; ray += 1) {
    const angle = (ray * 360) / 16
    const long = ray % 2 ? 1.2 : 1.42
    const spike = slab(
      [
        [-0.075, 0.5],
        [0.075, 0.5],
        [0, 0.5 + long],
      ],
      0.012,
    )
    set.add(
      ray % 2 ? 'gilt' : 'verdigris',
      move(spike, at(dome.x, 0.013, dome.z), turns(facing(angle), spin(at(1, 0, 0), -90))),
      'inlay' + (ray % 4),
    )
  }
}

/** Twelve brass petals round the place that has to catch the light. */
function sunflower(set: Collection, { x, y, z }: { x: number; y: number; z: number }, heading: number) {
  const turn = facing(-90 - heading * 45)
  const near = 'flower' + heading
  const petals = [
    ...Array.from({ length: 12 }, (_, index) => {
      const long = index % 2 ? 0.34 : 0.42
      const petal = slab(
        [
          [-0.02, 0.13],
          [0.02, 0.13],
          [0.062, long * 0.68],
          [0, long],
          [-0.062, long * 0.68],
        ],
        0.02,
      )
      return move(
        move(petal, at(0, 0, 0.03), spin(at(1, 0, 0), index % 2 ? 14 : 24)),
        at(0, 0, 0),
        spin(at(0, 0, 1), index * 30),
      )
    }).flat(),
    ...move(
      lathe(
        [
          [0.19, 0],
          [0.19, 0.04],
          [0.15, 0.07],
          [0.125, 0.05],
        ],
        36,
        35,
      ),
      at(0, 0, 0),
      spin(at(1, 0, 0), 90),
    ),
  ]
  set.add('gilt', move(petals, at(x, y, z), turn), near)
}

export function furnishDome(set: Collection) {
  sky(set)
  floor(set)
  const gap = 0.24
  const [entry, side] = [doorways.dome, niches.dome]
  for (let edge = 0; edge < 8; edge += 1) {
    const [from, to] = [point(edge), point(edge + 1)]
    set.add(
      'limestone',
      moulding({ ...from, y: spring + 0.2 }, { ...to, y: spring + 0.2 }, cornice),
      'dome-cornice' + edge,
    )
    set.add('limestone', move(column(spring - 0.1, 0.16), point(edge, corner - 0.24)), 'dome-column' + edge)
    if (edge === 1 || edge === 7) continue
    dado(set, from, to, 'dome-wall' + edge)
    // A blind arch on every closed side.
    const angle = ((edge + 1) * Math.PI) / 4
    const place = at(
      dome.x + Math.cos(angle) * (dome.apothem - 0.02),
      0,
      dome.z + Math.sin(angle) * (dome.apothem - 0.02),
    )
    set.add(
      'limestone',
      move(archivolt(1.25, 2.3, 0.18, 0.14), place, facing(90 - (angle * 180) / Math.PI)),
      'dome-arch' + edge,
    )
    medallion(set, at(place.x, 2.52, place.z), 90 - (angle * 180) / Math.PI + 180, 0.6, edge)
  }
  const south = entry.north
  for (const [a, b] of [
    [point(1), at(entry.east + gap, 0, south)],
    [at(entry.west - gap, 0, south), point(2)],
    [point(7), at(side.west, 0, side.north - 0.2)],
    [at(side.west, 0, side.south + 0.2), point(0)],
  ] as const)
    dado(set, a, b, 'dome-gap' + a.x)
  nicheWay(set, side.west, (side.north + side.south) / 2, -1)
  furnishPlate(set, 1)
  for (const { position3D, heading } of flowers) sunflower(set, position3D, heading)
}
