import { scale3D, add3D, clamp, cross, dot, length3D, normalize3D, subtract3D } from '@automataframework/core'
import { mix3D, smooth } from '../cloth/tube.ts'
import type { Mannequin3D } from '../garment-form/mannequin.ts'
import { cast3D, facets3D } from './cast.ts'
import type { Panel3D, Trim3D } from '../recipe-outfit/outfit.ts'
import {
  between3D,
  blend3D,
  facing,
  gridIndices3D,
  shares3D,
  type Bound3D,
  type ClothPanel3D,
  type Paint3D,
  type PatchMesh3D,
} from '../garment-detail/patch.ts'

/** The stand and fall include the gusset corners. The last strip of a torso panel forms the neckline. */
export function collarRows(name: string | undefined, rows: number, panel?: Panel3D) {
  if (name === 'collar') return rows
  return panel?.on === 'torso' && panel.along.at(-1)?.at === 'neck_01' ? 2 : 0
}

// Shares of the stand up to 1, then of the fall from 1 to 2. The last row turns the edge under.
const rows = [0, 0.6, 1, 1.08, 1.3, 1.6, 2, 2]
/** Vertices along a front edge of the neckline and along the back. */
const counts = [8, 17, 8]
/** Room between the fall and the cloth it rests on, in metres. */
const room = 0.005

/**
 * Raise a stand from the neckline, roll it over and lay the fall on the shoulders. `spread` runs from a collar folded
 * flat at 0 to one turned up at 1. The points always lie on the front, and a gusset closes each front end.
 */
export function collar3D(
  cloths: ClothPanel3D[],
  { stand, fall, point, spread }: Extract<Trim3D, { kind: 'collar' }>,
  figure: Mannequin3D,
  ease: number,
  paint: Paint3D,
): PatchMesh3D[] {
  // Follow the neckline from one front edge around the nape to the other.
  const line: Bound3D[] = []
  for (const [index, cloth] of cloths.entries()) {
    const count = counts[index] ?? counts[0]!
    for (let i = index ? 1 : 0; i < count; i++)
      line.push(cloth.at(index === 2 ? 1 - i / (count - 1) : i / (count - 1), 1))
  }
  for (let i = 1; i < line.length - 1; i++)
    line[i] = between3D(line[i]!, between3D(line[i - 1]!, line[i + 1]!, 0.5), 0.5)
  const nu = line.length
  const coat = cloths.flatMap(({ vertices, nu: across, nv }) => facets3D(vertices, gridIndices3D(across, nv)))
  const neck = figure.supports.filter(({ joints: [name] }) => name.startsWith('neck_'))
  const heart = { ...figure.axis, y: figure.neck - 0.16 }
  /** Rest a `share` of the way onto the cloth below, and move with that cloth as far as it is `held`. */
  function settle(place: Bound3D, share: number, held: number, gap: number): Bound3D {
    const offset = subtract3D(place.point, heart)
    const distance = length3D(offset),
      ray = scale3D(offset, 1 / distance)
    const hit = cast3D(heart, ray, coat)
    if (!hit) return place
    const under = blend3D(hit.facet.map((corner, i) => [corner, hit.shares[i]!]))
    const floor = Math.max(
      hit.distance + gap / Math.max(0.4, dot(ray, under.normal)),
      ...neck.map((section) => section.cast(heart, ray) + gap),
    )
    return {
      point: add3D(heart, scale3D(ray, Math.max(floor, distance + (floor - distance) * share))),
      normal: place.normal,
      joints: blend3D([
        [place, 1 - held],
        [under, held],
      ]).joints,
    }
  }
  const grid: Bound3D[] = rows.flatMap((t, row) =>
    line.map((base, i): Bound3D => {
      const { turn, side } = figure.heading(base.point)
      const front = smooth(1 - Math.min(i, nu - 1 - i) / 6)
      const hand = i < nu / 2 ? 1 : -1
      const height = stand * (1 - 0.45 * front)
      const top = add3D(base.point, add3D(scale3D(side, 0.004 + 0.006 * spread), { x: 0, y: height, z: 0 }))
      // The stand starts inside the neckline, so its smoothed base leaves no gap over the cloth.
      const foot = add3D(base.point, add3D(scale3D(side, -0.003), { x: 0, y: -0.009, z: 0 }))
      if (t <= 1) return { ...base, point: mix3D(foot, top, t) }
      const over = t - 1
      const under = row === rows.length - 1
      const length = (fall + point * front * front) * over
      const level = figure.neck
      const pace = 0.02 / length3D(subtract3D(figure.torso(level, turn), figure.torso(level - 0.02, turn)))
      const lying = figure.torso(level - length * pace, turn + 0.7 * hand * front * over * point, ease + room)
      const crest = add3D(
        top,
        add3D(scale3D(side, 0.011 * smooth(over / 0.12)), { x: 0, y: 0.003 - 0.02 * over, z: 0 }),
      )
      const raised = add3D(crest, scale3D(add3D(scale3D(side, 0.62), { x: 0, y: -0.62, z: 0 }), length))
      const turned = spread * (1 - 0.35 * over) * (1 - front)
      const place = { ...base, point: mix3D(crest, mix3D(lying, raised, turned), smooth(over / 0.62)) }
      const share = smooth(over / 0.62) * (1 - turned)
      // The points move with the front they lie on. The nape partly stays with the neck, so it rests a little higher.
      const lifted = room + 0.002 * (1 - front) ** 2
      return settle(place, share, share * (0.75 + 0.25 * front), under ? 0.0005 : lifted)
    }),
  )
  const read = (row: number, column: number) =>
    grid[clamp(row, 0, rows.length - 1) * nu + clamp(column, 0, nu - 1)]!.point
  const normals = grid.map((_, i) => {
    const row = Math.floor(i / nu),
      column = i % nu
    const across = subtract3D(read(row, column + 1), read(row, column - 1))
    return normalize3D(cross(subtract3D(read(row + 1, column), read(row - 1, column)), across))
  })
  const nape = 4 * nu + (nu >> 1)
  const sign = dot(normals[nape]!, figure.heading(grid[nape]!.point).side) < 0 ? -1 : 1
  for (const [i, vertex] of grid.entries()) vertex.normal = scale3D(normals[i]!, sign)
  /** Close the fold between the stand and the fall at one front end. */
  function gusset(column: number): PatchMesh3D {
    const half = rows.length / 2
    const pairs = Array.from({ length: half }, (_, row) => [
      grid[row * nu + column]!,
      grid[(rows.length - 1 - row) * nu + column]!,
    ])
    const [a, b] = pairs[0]!,
      c = pairs[2]![1]!
    const flat = normalize3D(cross(subtract3D(b!.point, a!.point), subtract3D(c.point, a!.point)))
    const outward = subtract3D(a!.point, line[nu >> 1]!.point)
    const normal = scale3D(flat, dot(flat, outward) < 0 ? -1 : 1)
    const vertices = pairs.flat().map(({ point: place, joints }) => ({ point: place, normal, joints }))
    return {
      patch: { nu: 2, nv: half, width: fall, height: stand + point, detail: 1, paint: { ...paint, marks: [] } },
      vertices,
      indices: gridIndices3D(2, half, 0, facing(vertices, 2)),
    }
  }
  return [
    {
      patch: {
        name: 'collar',
        nu,
        nv: rows.length,
        rows: shares3D([0.6 * stand, 0.4 * stand, 0.08 * fall, 0.22 * fall, 0.3 * fall, 0.4 * fall, 0.003]),
        width: 0.5,
        height: stand + fall + point / 2,
        detail: 1.3,
        paint,
      },
      vertices: grid,
      indices: gridIndices3D(nu, rows.length, 0, facing(grid, nu)),
    },
    gusset(0),
    gusset(nu - 1),
  ]
}
