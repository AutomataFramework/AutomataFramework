import { facing, spin, turns } from '../build/mesh.ts'
import { type Shape, box, circle, lathe, move, ring, slab, tube } from '../build/shape.ts'
import { at, beamHeight, doorways, hall, heights, slit } from '../rules/plan.ts'
import { type Collection, above, archivolt, column, cornice, dado, doorway, medallion, moulding } from './parts.ts'

/** Large slabs with a small green stone at every crossing. */
function paving(set: Collection, west: number, east: number, north: number, south: number) {
  const gap = 0.006
  const cut = 0.17
  for (let x = Math.ceil(west); x < east; x += 1)
    for (let z = Math.ceil(north); z < south; z += 1) {
      const [w, e, n, s] = [x + gap, Math.min(east, x + 1) - gap, z + gap, Math.min(south, z + 1) - gap]
      const outline = [
        [w + cut, -s],
        [e - cut, -s],
        [e, -s + cut],
        [e, -n - cut],
        [e - cut, -n],
        [w + cut, -n],
        [w, -n - cut],
        [w, -s + cut],
      ] as const
      set.add(
        'marble',
        move(slab(outline, 0.024), at(0, 0.002, 0), spin(at(1, 0, 0), -90)),
        'paving' + Math.floor(x / 2) + Math.floor(z / 2),
      )
    }
  for (let x = Math.ceil(west); x <= east; x += 1)
    for (let z = Math.ceil(north); z <= south; z += 1) {
      const half = cut - gap * 1.5
      const place = slab(
        [
          [half, 0],
          [0, half],
          [-half, 0],
          [0, -half],
        ],
        0.024,
      )
      set.add(
        'verdigris',
        move(place, at(x, 0.002, z), spin(at(1, 0, 0), -90)),
        'paving' + Math.floor(x / 2) + Math.floor(z / 2),
      )
    }
}

/** A brass telescope on three wooden legs. */
function telescope(set: Collection) {
  const place = at(-2.95, 0, 3.05)
  const near = 'telescope'
  const head = at(place.x, 1.28, place.z)
  for (const angle of [0.4, 2.5, 4.6])
    set.add(
      'walnut',
      tube([head, at(place.x + Math.cos(angle) * 0.52, 0.02, place.z + Math.sin(angle) * 0.52)], 0.024, 8),
      near,
    )
  const aim = turns(facing(-38), spin(at(1, 0, 0), 55))
  const barrel: Shape = lathe(
    [
      [0.045, -0.78],
      [0.055, -0.76],
      [0.055, -0.7],
      [0.034, -0.68],
      [0.034, -0.45],
      [0.052, -0.44],
      [0.052, -0.36],
      [0.048, -0.34],
      [0.048, 0.1],
      [0.064, 0.12],
      [0.064, 0.18],
      [0.06, 0.2],
      [0.06, 0.74],
      [0.075, 0.76],
      [0.078, 0.9],
      [0.07, 0.91],
      [0.066, 0.8],
      [0, 0.79],
    ],
    28,
    30,
  )
  set.add('gilt', move(barrel, at(head.x, head.y + 0.08, head.z), aim), near)
  set.add(
    'bronze',
    move(
      lathe(
        [
          [0, -0.1],
          [0.07, -0.1],
          [0.075, 0],
          [0.05, 0.05],
          [0, 0.06],
        ],
        20,
      ),
      head,
    ),
    near,
  )
}

/** A desk with books, a globe and a rolled chart. */
function desk(set: Collection) {
  const [x, z] = [3.35, 2.95]
  const near = 'desk'
  set.add('walnut', move(box(1.1, 0.055, 1.7, 0.01), at(x, 0.78, z)), near)
  set.add('walnut', move(box(0.98, 0.13, 1.58, 0.006), at(x, 0.69, z)), near)
  for (const dx of [-0.47, 0.47])
    for (const dz of [-0.76, 0.76])
      set.add(
        'walnut',
        move(
          lathe(
            [
              [0.03, 0],
              [0.04, 0.02],
              [0.024, 0.08],
              [0.036, 0.3],
              [0.024, 0.42],
              [0.044, 0.5],
              [0.044, 0.7],
            ],
            12,
          ),
          at(x + dx, 0, z + dz),
        ),
        near,
      )
  const books = [
    ['cloth', 0.34, 0.05, 0.25, 12],
    ['verdigris', 0.3, 0.06, 0.22, -6],
    ['walnut', 0.27, 0.045, 0.2, 20],
  ] as const
  let y = 0.81
  for (const [material, w, h, d, angle] of books) {
    set.add(material, move(box(w, h, d, 0.004), at(x + 0.1, y + h / 2, z + 0.52), facing(angle)), near)
    set.add(
      'paper',
      move(box(w - 0.012, h - 0.016, d + 0.004), at(x + 0.108, y + h / 2, z + 0.522), facing(angle)),
      near,
    )
    y += h
  }
  set.add('paper', move(box(0.62, 0.004, 0.44), at(x - 0.1, 0.81, z - 0.1), facing(9)), near)
  set.add(
    'paper',
    move(tube([at(-0.3, 0, 0), at(0.3, 0, 0)], 0.028, 12), at(x - 0.05, 0.84, z - 0.52), facing(24)),
    near,
  )
  const globe = at(x + 0.24, 1.13, z + 0.02)
  set.add(
    'verdigris',
    move(
      lathe(
        circle(0.17, 21, -Math.PI / 2, Math.PI / 2).map(({ x: r, y: up }) => [r, up] as const),
        32,
        60,
      ),
      globe,
    ),
    near,
  )
  set.add('gilt', move(ring(0.195, 0.009, 48, 8), globe, spin(at(0, 0, 1), 23)), near)
  set.add('gilt', move(ring(0.2, 0.007, 48, 8), globe, spin(at(1, 0, 0), 90)), near)
  set.add(
    'gilt',
    move(
      lathe(
        [
          [0.1, 0],
          [0.1, 0.012],
          [0.03, 0.03],
          [0.014, 0.06],
          [0.014, 0.13],
        ],
        24,
      ),
      at(globe.x, 0.808, globe.z),
    ),
    near,
  )
}

/** The brass eye in the west wall that lets the one ray in. */
function eye(set: Collection) {
  const near = 'eye'
  const turn = spin(at(0, 0, 1), -90)
  const place = at(hall.west, beamHeight, slit.z)
  set.add(
    'gilt',
    move(
      lathe(
        [
          [0.42, 0],
          [0.42, 0.03],
          [0.37, 0.05],
          [0.33, 0.04],
          [0.3, 0.07],
          [0.2, 0.09],
          [0.17, 0.16],
          [0.13, 0.2],
          [0.09, 0.2],
          [0.075, 0.1],
        ],
        48,
        35,
      ),
      place,
      turn,
    ),
    near,
  )
  set.add(
    'daylight',
    move(
      lathe(
        [
          [0.08, 0.11],
          [0, 0.112],
        ],
        24,
      ),
      place,
      turn,
    ),
    near,
  )
  for (let ray = 0; ray < 16; ray += 1) {
    const long = ray % 2 ? 0.16 : 0.28
    const angle = (ray * 360) / 16
    const spike = slab(
      [
        [-0.035, 0.44],
        [0.035, 0.44],
        [0, 0.44 + long],
      ],
      0.03,
    )
    set.add(
      'gilt',
      move(spike, at(place.x + 0.015, place.y, place.z), turns(facing(90), spin(at(0, 0, 1), angle))),
      near,
    )
  }
}

export function furnishHall(set: Collection) {
  const { west, east, north, south } = hall
  paving(set, west, east, north, south)
  const door = doorways.court
  const runs = [
    [at(west, 0, north), at(door.west - 0.24, 0, north)],
    [at(door.east + 0.24, 0, north), at(east, 0, north)],
    [at(east, 0, north), at(east, 0, south)],
    [at(west, 0, south), at(east, 0, south)],
    [at(west, 0, north), at(west, 0, south)],
  ] as const
  for (const [index, [from, to]] of runs.entries()) dado(set, from, to, 'hall-wall' + index)
  const top = heights.hall
  const corners = [at(west, top, north), at(east, top, north), at(east, top, south), at(west, top, south)]
  for (const [index, from] of corners.entries())
    set.add('limestone', moulding(from, corners[(index + 1) % 4]!, cornice), 'hall-cornice' + index)
  // A blind arcade along the east wall. The bay across from the eye is where the ray first falls.
  for (const z of [-3.05, -0.35, 2.35])
    set.add('limestone', move(column(2.45, 0.13), at(east - 0.16, 0, z)), 'arcade' + z)
  for (const z of [-1.7, 1]) {
    const arch = above(archivolt(1.12, 2.45, 0.2, 0.2), 2.4)
    set.add('limestone', move(arch, at(east - 0.05, 0, z), facing(90)), 'arcade-arch' + z)
  }
  for (const z of [-2.7, -0.9, 0.9, 2.7]) {
    set.add('walnut', move(box(east - west, 0.28, 0.24, 0.02), at(0, top - 0.14, z)), 'beam' + z)
    for (const side of [-1, 1])
      set.add('limestone', move(box(0.26, 0.3, 0.3, 0.03), at(side * (east - 0.13), top - 0.42, z)), 'corbel' + z)
  }
  // Window dressing.
  for (const z of [-2.35, 2.65]) {
    const near = 'window' + z
    set.add('limestone', move(box(0.34, 0.1, 1.4, 0.015), at(west + 0.08, 1.86, z)), near)
    set.add('limestone', move(box(0.18, 0.16, 1.4, 0.015), at(west + 0.03, 3.78, z)), near)
    for (const side of [-1, 1])
      set.add('limestone', move(box(0.16, 1.82, 0.14, 0.012), at(west + 0.02, 2.8, z + side * 0.62)), near)
    set.add('blackened', move(box(0.04, 1.8, 0.035), at(west - 0.04, 2.8, z)), near)
    for (const y of [2.35, 2.8, 3.25]) set.add('blackened', move(box(0.03, 0.026, 1.1), at(west - 0.04, y, z)), near)
  }
  doorway(set, (door.west + door.east) / 2, door.north, door.south)
  eye(set)
  medallion(set, at(-1.9, 2.3, north), 0, 0.78, 3)
  for (const z of [-1.7, 1]) medallion(set, at(east, 2.35, z), -90, 0.6, z > 0 ? 5 : 6)
  telescope(set)
  desk(set)
}
