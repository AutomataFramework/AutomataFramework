import { clamp } from '@automataframework/core'
import { smoothNormals3D } from '../body-shape/body.ts'
import { fitGarment3D, point3D, type BodyMesh } from '../garment-fit/garment-fit.ts'
import { mannequin3D } from '../garment-envelope/mannequin.ts'
import { cloth3D, type Bound3D, type Cloth3D, type Mark3D, type Patch3D } from '../garment-patch/patch.ts'
import { collar3D } from '../garment-trim/collar.ts'
import { trims3D } from '../garment-trim/trims.ts'
import { bootTrims3D } from '../footwear/boot.ts'
import { last3D } from '../boot-last/last.ts'
import { clothWeights3D } from '../garment-bind/bind.ts'
import { bootRise, tailorGarment3D, drapePanel3D } from '../garment-tailor/tailor.ts'
import { stitchGarment3D } from '../garment-seams/seams.ts'
import { drapeGarment3D } from '../garment-drape/drape.ts'
import { garmentColour3D } from '../garment-pattern/garment-pattern.ts'
import type { Garment3D } from '../outfit-schema/schema.ts'

/** Cut, weld and drape one garment, then add its trims as further patches of the same layer. */
export function finishGarment3D(body: BodyMesh, garment: Garment3D, depth: number) {
  const { panels, seams = [], trims = [], fabric, weave = 'plain' } = garment
  const tailored = garment.cut === 'tailored'
  const grid = tailored ? tailorGarment3D(body, garment, depth) : fitGarment3D(body, garment)
  const stitched = stitchGarment3D(grid, seams)
  const draped = tailored
    ? { ...stitched, normals: smoothNormals3D(stitched.positions, stitched.indices) }
    : drapeGarment3D(body, stitched)
  // UV cuts need separate attribute tuples. Both sides use the same welded position and normal.
  const expand = (values: ArrayLike<number>, width: number) =>
    Array.from(
      { length: grid.ease.length * width },
      (_, i) => values[draped.remap[Math.floor(i / width)]! * width + (i % width)]!,
    )
  const pinned = new Set(draped.pins)
  const positions = expand(draped.positions, 3),
    normals = expand(draped.normals, 3),
    weights = expand(draped.weights, 4),
    joints = expand(draped.joints, 4)
  const pins = draped.remap.flatMap((index, i) => (pinned.has(index) ? [i] : []))
  const indices = grid.indices.slice()
  const figure = mannequin3D(body, garment.hang)

  const cloths = new Map<string, Cloth3D>()
  const patches: Patch3D[] = []
  let start = 0
  for (const panel of panels) {
    const { id, nu, nv } = panel
    const vertices = Array.from({ length: nu * nv }, (_, i): Bound3D => {
      const at = start + i
      return {
        point: point3D(positions, at * 3),
        normal: point3D(normals, at * 3),
        joints: [0, 1, 2, 3].map((slot) => [joints[at * 4 + slot]!, weights[at * 4 + slot]!]),
      }
    })
    start += nu * nv
    const cloth = cloth3D(nu, nv, vertices)
    cloths.set(id, cloth)
    const joined = seams.flatMap(({ join, trim, stitched: sewn = true }) =>
      join.filter((edge) => edge.startsWith(id + '.')).map((edge) => ({ edge: edge.slice(id.length + 1), trim, sewn })),
    )
    const accents = joined.filter(({ trim }) => trim).map(({ edge }) => edge)
    const marks = [
      ...joined.filter(({ sewn }) => sewn).map(({ edge }) => edgeMark(edge)),
      ...trims.flatMap((trim): Mark3D[] => {
        if (!('panel' in trim) || trim.panel !== id) return []
        if (trim.kind === 'seam') return [{ from: trim.from, to: trim.to, stitched: true }]
        return trim.kind === 'pocket' ? outline(trim.at, trim.size, trim.tilt ?? 0, cloth) : []
      }),
    ]
    const sample = tailored ? drapePanel3D(body, figure, panel) : undefined
    patches.push({
      nu,
      nv,
      width: cloth.width,
      height: cloth.height,
      detail: 1,
      paint: {
        weave,
        colour: tailored
          ? (u, v) => (garment.pattern === 'solid' ? fabric.shell : garmentColour3D(garment, u, 0.1 + 0.8 * v, accents))
          : (u, v) => garmentColour3D(garment, u, v, accents),
        ...(tailored && { marks }),
        ...(sample && panel.on !== 'torso' && { relief: relief(nu, nv, (u, v) => sample(u, v).crease) }),
      },
    })
  }
  const read = (id: string) => {
    const cloth = cloths.get(id)
    if (!cloth) throw new Error(`${garment.id} has no panel named ${id}.`)
    return cloth
  }
  const boot = (id: string) => {
    const panel = panels.find((item) => item.id === id)!
    return last3D(body, figure, panel.on.endsWith('-right') ? -1 : 1, panel.along[0]!.ease, bootRise(panel))
  }
  const weigh = clothWeights3D(body, depth)
  const pieces = [
    ...trims3D(garment, read),
    ...trims.flatMap((trim) => {
      if (trim.kind !== 'collar') return []
      const ease = panels.find(({ id }) => id === trim.panels[1])!.along.at(-1)!.ease
      const marks: Mark3D[] = [{ from: [0, 0.8], to: [1, 0.8], stitched: true }]
      return [collar3D(trim.panels.map(read), trim, figure, ease, { weave, colour: () => fabric.shell, marks })]
    }),
    ...bootTrims3D(garment, read, boot, (id) => {
      const last = boot(id),
        side = panels.find((panel) => panel.id === id)!.on.endsWith('-right') ? -1 : 1
      return (point) =>
        weigh(point, { region: 'foot', side, along: last.local(point).a }).map(({ joint, weight }) => [joint, weight])
    }),
  ]
  for (const { patch, vertices, indices: faces } of pieces) {
    const offset = positions.length / 3
    patches.push(patch)
    indices.push(...faces.map((index) => index + offset))
    for (const { point, normal, joints: bound } of vertices) {
      positions.push(point.x, point.y, point.z)
      normals.push(normal.x, normal.y, normal.z)
      for (let slot = 0; slot < 4; slot++) {
        joints.push(bound[slot]?.[0] ?? 0)
        weights.push(bound[slot]?.[1] ?? 0)
      }
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    weights,
    joints,
    coordinates: grid.coordinates,
    indices,
    pins,
    patches,
  }
}

/** Contact shadow around a pocket, drawn on the panel beneath it. */
function outline(
  at: readonly [number, number],
  [across, down]: readonly [number, number],
  tilt: number,
  cloth: Cloth3D,
): Mark3D[] {
  const corner = (x: number, y: number) =>
    [
      at[0] + ((x * across) / 2 - ((y * down) / 2) * tilt) / cloth.width,
      at[1] + ((y * down) / 2 + ((x * across) / 2) * tilt) / cloth.height,
    ] as const
  const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
  return corners.map((from, i) => ({ from, to: corners[(i + 1) % 4]!, stitched: false }))
}
function edgeMark(edge: string): Mark3D {
  const at = Number(edge[1])
  return edge[0] === 'u'
    ? { from: [at, 0], to: [at, 1], stitched: true }
    : { from: [0, at], to: [1, at], stitched: true }
}
/** Light the upper side of each crease and shade the lower one. */
function relief(nu: number, nv: number, height: (u: number, v: number) => number) {
  const columns = nu * 2,
    rows = nv * 4
  const table = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_value, column) => height(column / columns, row / rows)),
  )
  const read = (row: number, column: number) => table[clamp(row, 0, rows)]![Math.min(column, columns)]!
  return (u: number, v: number) => {
    const x = clamp(u) * columns,
      y = clamp(v) * rows
    const [column, row] = [Math.floor(x), Math.floor(y)]
    const slope = (at: number) => read(row + 1, at) - read(row - 1, at)
    const here = read(row, column) * (1 - y + row) + read(row + 1, column) * (y - row)
    const lit = slope(column) * (1 - x + column) + slope(column + 1) * (x - column)
    return 0.95 * lit + 0.32 * (here - 0.4)
  }
}
