import { clamp, scale3D, add3D, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Garment3D } from '../recipe-outfit/outfit.ts'
import {
  applique3D,
  facing,
  gridIndices3D,
  shares3D,
  sweep3D,
  type Bound3D,
  type ClothPanel3D,
  type Mark3D,
  type Paint3D,
  type PatchMesh3D,
} from '../garment-detail/patch.ts'
import { button3D } from '../garment-detail/trims.ts'
import { soleTop, type Last3D } from './last.ts'

type Bind = (point: Vector3D) => Bound3D['joints']
const wrap = (u: number) => u - Math.floor(u)

/** A lugged sole with a welt: flat on the ground, dark at the sides and wider than the upper. */
function sole3D(last: Last3D, bind: Bind, height: number, colour: string, welt: string): PatchMesh3D[] {
  const line = last.outline(25)
  const nu = line.length
  const rows = [
    [-1, 0],
    [0.002, 0],
    [0.0035, 0.1],
    [0.0035, 0.74],
    [0.005, 0.82],
    [0.0045, 1],
    [-0.016, 1.08],
  ] as const
  const vertices = rows.flatMap(([out, level], row) =>
    line.map(({ point, ray, share }): Bound3D => {
      // Lift the arch between the heel block and the ball.
      const arch = row < 3 && share > 0.3 && share < 0.46 ? 0.006 : 0
      const origin = { ...last.center, y: height * level }
      const room = last.reach(origin, ray) - length3D(subtract3D(point, { ...origin, y: point.y }))
      const edge = add3D(point, scale3D(ray, out + clamp(room, 0, 0.002)))
      const place = { ...(row ? edge : last.center), y: level * height + arch }
      return {
        point: place,
        normal: row < 2 ? { x: 0, y: -1, z: 0 } : row > 5 ? { x: 0, y: 1, z: 0 } : ray,
        joints: bind(place),
      }
    }),
  )
  const paint: Paint3D = {
    weave: 'rubber',
    colour: (_, v) => (v > 0.6 ? welt : colour),
    relief: (u, v) => (v > 0.6 ? 0.25 : v > 0.3 && (u * 34) % 1 < 0.3 ? -0.6 : 0),
  }
  return [
    {
      patch: { nu, nv: rows.length, width: 0.7, height: 0.06, detail: 1.2, paint },
      vertices,
      indices: gridIndices3D(nu, rows.length, 0, facing(vertices, nu)),
    },
  ]
}

/** Overlay leather on part of the upper. `from` and `to` are its square on the panel. */
function overlay3D(
  cloth: ClothPanel3D,
  [left, top]: readonly [number, number],
  [right, bottom]: readonly [number, number],
  lift: number,
  paint: Paint3D,
  curve = 0,
): PatchMesh3D {
  const columns = 11,
    rows = 5
  const vertices: Bound3D[] = []
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column < columns; column++) {
      const a = column / (columns - 1),
        b = Math.max(0, row - 1) / (rows - 1)
      const start = top + curve * (2 * a - 1) * (2 * a - 1)
      vertices.push(cloth.at(wrap(left + (right - left) * a), start + (bottom - start) * b, row ? lift : -0.001))
    }
  return {
    patch: {
      nu: columns,
      nv: rows + 1,
      rows: shares3D([0.04, 0.24, 0.24, 0.24, 0.24]),
      width: 0.12,
      height: 0.09,
      detail: 1.4,
      paint,
    },
    vertices,
    indices: gridIndices3D(columns, rows + 1, 0, facing(vertices, columns)),
  }
}

/** Stitch the heel counter onto the upper itself, from an arc over the heel straight down into the welt. */
export const counter3D: Mark3D[] = [-1, 1].flatMap((sign) =>
  [0, 0.022].flatMap((inset): Mark3D[] => {
    const at = (share: number) => 0.5 + sign * (0.5 - (0.2 - inset) * share)
    const top = (share: number) => 0.25 + inset + 0.05 * share * share
    const arc = [0, 0.25, 0.5, 0.75, 1].map((share) => [at(share), top(share)] as const)
    const ends = [...arc, [at(1), 0.5] as const]
    return ends.slice(1).map((to, i) => ({ from: ends[i]!, to, stitched: !inset }))
  }),
)

function cord3D(points: Bound3D[], thick: number, paint: Paint3D) {
  const tangents = points.map(({ normal }, i) => {
    const along = normalize3D(
      subtract3D(points[Math.min(i + 1, points.length - 1)]!.point, points[Math.max(0, i - 1)]!.point),
    )
    return normalize3D({
      x: normal.y * along.z - normal.z * along.y,
      y: normal.z * along.x - normal.x * along.z,
      z: normal.x * along.y - normal.y * along.x,
    })
  })
  const half = thick / 2
  const cord = sweep3D(
    points,
    tangents,
    [
      [-half, 0],
      [0, 1.35 * half],
      [half, 0],
    ],
    paint,
    2,
  )
  // Round the cord's shading across its width.
  const tilt = [-0.9, 0, 0.9]
  for (const [i, vertex] of cord.vertices.entries()) {
    const share = tilt[Math.floor(i / points.length)]!
    vertex.normal = normalize3D(add3D(vertex.normal, scale3D(tangents[i % points.length]!, share)))
  }
  return cord
}

/** Everything on a boot beyond its upper. The panel runs from the shaft at 0 to the toe at 1 with laces at its middle. */
export function bootTrims3D(
  garment: Garment3D,
  read: (panel: string) => ClothPanel3D,
  last: (panel: string) => Last3D,
  bind: (panel: string) => Bind,
) {
  const { shell, lining, trim: accent } = garment.fabric
  const leather = (marks: Mark3D[] = [], colour = shell): Paint3D => ({ weave: 'leather', colour: () => colour, marks })
  const lace: Paint3D = { weave: 'canvas', colour: () => lining, relief: () => 0.35 }
  return (garment.trims ?? []).flatMap((trim): PatchMesh3D[] => {
    if (trim.kind === 'sole')
      return sole3D(last(trim.panel), bind(trim.panel), Math.max(trim.height, soleTop), lining, accent)
    if (trim.kind === 'toe-cap') {
      const cloth = read(trim.panel)
      const from = 1 - trim.length / cloth.height
      const row: Mark3D[] = [0.09, 0.15].map((v) => ({ from: [0, v], to: [1, v], stitched: true }))
      const cap = overlay3D(cloth, [0.2, from], [0.8, 0.995], 0.0022, leather(row), 0.07)
      return [cap]
    }
    if (trim.kind !== 'laces') return []
    const cloth = read(trim.panel)
    const start = 0.07,
      end = 0.6,
      gap = 0.05
    const tongue = applique3D(
      cloth,
      [0.5, (start + end) / 2 - 0.02],
      [0.036, (end - start) * cloth.height],
      0.0025,
      leather([], shell),
      {
        nu: 2,
        nv: 9,
      },
    )
    const facings = [-1, 1].map((sign) =>
      applique3D(
        cloth,
        [0.5 + sign * (gap + 0.035), (start + end) / 2 - 0.01],
        [0.026, (end - start + 0.05) * cloth.height],
        0.0042,
        leather([{ from: [0.5 - 0.4 * sign, 0], to: [0.5 - 0.4 * sign, 1], stitched: true }]),
        { nu: 2, nv: 9 },
      ),
    )
    // Space the rows by distance along the instep, where the panel's own rows crowd together.
    const steps = Array.from({ length: 41 }, (_, i) => start + ((end - start) * i) / 40)
    const travelled = [0]
    for (let i = 1; i < steps.length; i++)
      travelled.push(
        travelled[i - 1]! + length3D(subtract3D(cloth.at(0.5, steps[i]!).point, cloth.at(0.5, steps[i - 1]!).point)),
      )
    const row = (i: number) =>
      steps[travelled.findIndex((distance) => distance >= (travelled.at(-1)! * i) / trim.rows - 1e-9)]!
    const pieces = [tongue].concat(facings)
    for (let i = 0; i <= trim.rows; i++)
      for (const sign of [-1, 1]) {
        const eyelet = [0.5 + sign * (gap + 0.022), row(i)] as const
        pieces.push(button3D(cloth, eyelet, 0.0075, 0.0042, accent))
        if (i === trim.rows) continue
        const path = Array.from({ length: 4 }, (_, j) => {
          const t = j / 3
          const arc = 4 * t * (1 - t)
          return cloth.at(
            eyelet[0] - 2 * sign * (gap + 0.022) * t,
            row(i) + (row(i + 1) - row(i)) * t,
            0.0045 + (sign > 0 ? 0.0035 : 0.002) * arc,
          )
        })
        pieces.push(cord3D(path, 0.0045, lace))
      }
    pieces.push(...bow(cloth, row(0) + 0.015, lace))
    return pieces
  })
}

function bow(cloth: ClothPanel3D, v: number, paint: Paint3D) {
  return [-1, 1].flatMap((sign) => {
    const loop = [
      [0, 0, 0.006],
      [0.02, -0.012, 0.012],
      [0.04, -0.008, 0.013],
      [0.047, 0.004, 0.011],
      [0.036, 0.012, 0.009],
      [0.016, 0.006, 0.008],
      [0, 0, 0.007],
    ]
    const tail = [
      [0, 0, 0.007],
      [0.012, 0.014, 0.01],
      [0.021, 0.03, 0.009],
      [0.026, 0.045, 0.007],
    ]
    return [loop, tail].map((points) =>
      cord3D(
        points.map(([x, y, lift]) => cloth.at(0.5 + (sign * x!) / cloth.width, v + y! / cloth.height, lift)),
        0.0045,
        paint,
      ),
    )
  })
}
