import { add3D, clamp, cross3D, dot3D, length3D, normalize3D, subtract3D } from '@automataframework/core'
import { mix3D, smooth } from '../cloth-tube/tube.ts'
import type { Mannequin3D } from '../garment-envelope/mannequin.ts'
import type { Trim3D } from '../outfit-schema/schema.ts'
import {
  between3D,
  facing,
  gridIndices3D,
  type Bound3D,
  type Cloth3D,
  type Paint3D,
  type PatchMesh3D,
} from '../garment-patch/patch.ts'
import { scaled3D } from '../xpbd/xpbd.ts'

// Shares of the stand up to 1, then of the fall from 1 to 2. The last rows turn the edge under.
const rows = [0, 0.4, 0.8, 1, 1.06, 1.16, 1.32, 1.5, 1.68, 1.84, 2, 2, 1.8]
/**
 * Raise a stand from the neckline, roll it over and lay the fall on the shoulders. `spread` runs from a collar folded
 * flat at 0 to one turned up at 1.
 */
export function collar3D(
  cloths: Cloth3D[],
  { stand, fall, point, spread }: Extract<Trim3D, { kind: 'collar' }>,
  figure: Mannequin3D,
  ease: number,
  paint: Paint3D,
): PatchMesh3D {
  // Follow the neckline from one front edge around the nape to the other.
  const line: Bound3D[] = []
  for (const [index, cloth] of cloths.entries()) {
    const count = index === 1 ? 23 : 13
    for (let i = index ? 1 : 0; i < count; i++)
      line.push(cloth.at(index === 2 ? 1 - i / (count - 1) : i / (count - 1), 1))
  }
  for (let pass = 0; pass < 3; pass++)
    for (let i = 1; i < line.length - 1; i++)
      line[i] = between3D(line[i]!, between3D(line[i - 1]!, line[i + 1]!, 0.5), 0.5)
  const nu = line.length
  const grid: Bound3D[] = rows.flatMap((t, row) =>
    line.map((base, i): Bound3D => {
      const { turn, side } = figure.heading(base.point)
      const front = smooth(1 - Math.min(i, nu - 1 - i) / 10)
      const hand = i < nu / 2 ? 1 : -1
      const height = stand * (1 - 0.45 * front)
      const top = add3D(base.point, add3D(scaled3D(side, 0.004 + 0.006 * spread), { x: 0, y: height, z: 0 }))
      const { normal, joints } = base
      // The stand starts inside the neckline, so its smoothed base leaves no gap over the cloth.
      const foot = add3D(base.point, add3D(scaled3D(side, -0.003), { x: 0, y: -0.009, z: 0 }))
      if (t <= 1) return { point: mix3D(foot, top, t), normal, joints }
      const over = t - 1
      const under = row > rows.length - 3 ? 0.003 : 0
      const length = (fall + point * front * front) * over
      const level = figure.neck
      const pace = 0.02 / length3D(subtract3D(figure.torso(level, turn), figure.torso(level - 0.02, turn)))
      const lying = figure.torso(
        level - length * pace,
        turn + (hand * front * over * point * 0.35) / 0.5,
        ease + 0.0075 - under,
      )
      const crest = add3D(
        top,
        add3D(scaled3D(side, 0.011 * smooth(over / 0.12)), { x: 0, y: 0.003 - 0.02 * over, z: 0 }),
      )
      const raised = add3D(crest, scaled3D(add3D(scaled3D(side, 0.62), { x: 0, y: -0.62, z: 0 }), length))
      const rested = mix3D(lying, raised, spread * (1 - 0.35 * over) * (1 - 0.8 * front))
      return { point: mix3D(crest, rested, smooth(over / 0.62)), normal, joints }
    }),
  )
  const read = (row: number, column: number) =>
    grid[clamp(row, 0, rows.length - 1) * nu + clamp(column, 0, nu - 1)]!.point
  const normals = grid.map((_, i) => {
    const row = Math.floor(i / nu),
      column = i % nu
    const across = subtract3D(read(row, column + 1), read(row, column - 1))
    return normalize3D(cross3D(subtract3D(read(row + 1, column), read(row - 1, column)), across))
  })
  const nape = 7 * nu + (nu >> 1)
  const sign = dot3D(normals[nape]!, figure.heading(grid[nape]!.point).side) < 0 ? -1 : 1
  for (const [i, vertex] of grid.entries()) vertex.normal = scaled3D(normals[i]!, sign)
  return {
    patch: { nu, nv: rows.length, width: 0.5, height: stand + fall + point / 2, detail: 1.3, paint },
    vertices: grid,
    indices: gridIndices3D(nu, rows.length, 0, facing(grid, nu)),
  }
}
