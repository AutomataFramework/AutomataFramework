import { facets } from '../outfit-sync/sync.ts'
import { refineChords } from '../garment-refine/refine.ts'
import { clamp, dot, subtract3D } from '@automataframework/core'
import { smoothNormals3D } from '../body/body.ts'
import { fitGarment, point3D } from '../garment-cut/garment-fit.ts'
import {
  readClothPanel3D,
  type Bound3D,
  type ClothPanel3D,
  type Mark3D,
  type Patch3D,
} from '../garment-detail/patch.ts'
import { collar3D } from '../garment-sew/collar.ts'
import { trims3D } from '../garment-detail/trims.ts'
import { bootTrims3D, counter3D } from '../footwear/boot.ts'
import { stack, contactGrid, clearLining } from '../garment-sew/stack.ts'
import type { Facet3D } from '../garment-sew/cast.ts'
import type { Fitting3D } from '../garment-drape/fitting.ts'
import { bootRise } from '../garment-drape/layers.ts'
import { tailorGarment3D } from '../garment-sew/tailor.ts'
import type { Crease3D } from '../garment-detail/crease.ts'
import { stitchGarment } from '../garment-cut/seams.ts'
import { tailor } from '../garment-support/support.ts'
import { drapePanels } from '../garment-drape/drape.ts'
import { garmentColour } from '../garment-detail/garment-pattern.ts'
import type { Garment3D } from '../recipe-outfit/outfit.ts'

/**
 * Cut, weld and drape one garment, then add its trims as further patches of the same layer. A strap rests on the cloth
 * `beneath` it.
 */
export function finishGarment3D(
  fitting: Fitting3D,
  garment: Garment3D,
  depth: number,
  beneath: readonly Facet3D[] = [],
  outerLayers = false,
) {
  const { body } = fitting
  const { panels, seams = [], trims = [], fabric, weave = 'plain' } = garment
  const tailored = garment.cut === 'tailored'
  const arms = body.rig.joints.map(({ name }) => /^(upperarm|lowerarm|hand)_/.test(name))
  const sling = panels.some(({ on }) => on.startsWith('sling'))
  const trunk = panels.every(({ on }) => on === 'torso' || on === 'band')
  const sleeved = tailored && panels.some(({ on }) => on.startsWith('arm'))
  const support =
    sling || trunk || sleeved
      ? beneath.filter(([a]) => a.joints.reduce((sum, [joint, weight]) => sum + (arms[joint] ? weight : 0), 0) <= 0.5)
      : beneath
  const boots = panels.every(({ on }) => on.startsWith('foot-'))
  const lining = boots && support.length ? contactGrid(support, 0.2) : undefined
  const lastFor = fitting.lasts(
    lining &&
      ((point, ray) => {
        const hit = lining(point, ray)
        let reach = hit?.distance ?? -Infinity
        // Carry the hem into the next ring. A ray just below an open edge misses the cloth.
        for (const facet of lining.nearby(point) ?? [])
          for (const vertex of facet) {
            const delta = subtract3D(vertex.point, point)
            const projection = dot(delta, ray)
            const lateral = Math.sqrt(Math.max(0, dot(delta, delta) - projection * projection))
            if (delta.y >= 0 && lateral <= 0.04 && projection < 0.07)
              reach = Math.max(reach, projection - 0.7 * lateral)
          }
        return Math.max(0, reach + 2 * garment.thickness)
      }),
  )
  const contoured =
    tailored || panels.every((panel) => panel.on === 'torso' && panel.along.every(({ at }) => at !== 'neck_01'))
  const cut = contoured ? tailorGarment3D(fitting, garment, depth, lastFor, support) : undefined
  const grid = cut ?? fitGarment(body, garment)
  const stitched = stitchGarment(grid, seams)
  const torso = new Set<number>()
  let panelStart = 0
  for (const { on, nu, nv } of panels) {
    if (on === 'torso') for (let i = panelStart; i < panelStart + nu * nv; i++) torso.add(stitched.remap[i]!)
    panelStart += nu * nv
  }
  const draped = contoured
    ? { ...stitched, normals: smoothNormals3D(stitched.positions, stitched.indices) }
    : drapePanels(body, stitched, torso)
  if (panels.every(({ on }) => on === 'head'))
    draped.positions = tailor(
      draped.positions,
      fitting.figure().supports.filter(({ joints }) => joints[0] === 'head'),
      garment.thickness,
    )
  // The last fits the shaft as a closed surface. Moving its vertices separately
  // opens a gap between the boot and the sole.
  const legs = panels.some(({ on }) => on.startsWith('leg'))
  const waist = legs && !outerLayers
  const band = panels.every(({ on }) => on === 'band')
  const skirt = panels.every(({ on }) => on === 'skirt')
  const fast = tailored && !panels.some(({ on }) => ['skirt', 'hat', 'band'].includes(on))
  const loose = skirt || (!contoured && panels.length === 1 && !seams.length)
  const pad = loose ? 0.004 : 0.0015
  if (!boots) {
    const axis = trunk || sleeved ? fitting.figure().axis : undefined
    const surface = support.length ? contactGrid(support, axis ? 0.3 : 0.72) : undefined

    fitting.settle(band)(draped, fast ? 'chords' : contoured ? 'contour' : 'full', pad)
    if (waist) {
      const flesh = contactGrid(facets(body), 0.5)
      stack(draped, flesh, garment.thickness, false, fitting.figure().axis, torso)
      clearLining(draped, flesh, fitting.settle(band).poses, fitting.figure().axis, torso)
    }
    draped.normals = smoothNormals3D(draped.positions, draped.indices)
    if (surface) {
      if (sleeved) {
        stack(draped, contactGrid(beneath), garment.thickness, false)
        draped.normals = smoothNormals3D(draped.positions, draped.indices)
      }
      if (!fast || sleeved) clearLining(draped, surface, fitting.settle(band).poses, axis, sleeved ? torso : undefined)
      stack(draped, surface, garment.thickness, sling, axis, sleeved ? torso : undefined)
      if (!fast) fitting.settle(band)(draped, 'vertices', pad)
      draped.normals = smoothNormals3D(draped.positions, draped.indices)
    }
  }
  // UV cuts need separate attribute tuples. Both sides use the same welded position and normal.
  const expand = (values: ArrayLike<number>, width: number) =>
    Array.from(
      { length: grid.ease.length * width },
      (_, i) => values[draped.remap[Math.floor(i / width)]! * width + (i % width)]!,
    )
  const pinned = new Set(draped.pins)
  const free = new Set([...draped.free.values()].flat())
  const positions = expand(draped.positions, 3),
    normals = expand(draped.normals, 3),
    weights = expand(draped.weights, 4),
    joints = expand(draped.joints, 4)
  const pins = draped.remap.flatMap((index, i) => (pinned.has(index) ? [i] : []))
  const details: number[] = []
  const cloths = new Map<string, ClothPanel3D>()
  const patches: Patch3D[] = []
  let start = 0
  for (const [index, panel] of panels.entries()) {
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
    const cloth = readClothPanel3D(nu, nv, vertices)
    cloths.set(id, cloth)
    const joined = seams.flatMap(({ join, trim, stitched: sewn = true }) =>
      join.filter((edge) => edge.startsWith(id + '.')).map((edge) => ({ edge: edge.slice(id.length + 1), trim, sewn })),
    )
    const accents = joined.filter(({ trim }) => trim).map(({ edge }) => edge)
    const marks = [
      ...joined.filter(({ sewn }) => sewn).map(({ edge }) => edgeMark(edge)),
      ...trims.flatMap((trim): Mark3D[] => {
        if (!('panel' in trim) || trim.panel !== id) return []
        if (trim.kind === 'toe-cap') return counter3D
        if (trim.kind === 'seam') return [{ from: trim.from, to: trim.to, stitched: true }]
        return trim.kind === 'pocket' ? outline(trim.at, trim.size, trim.tilt ?? 0, cloth) : []
      }),
    ]
    const crease = cut?.creases[index]
    patches.push({
      nu,
      nv,
      width: cloth.width,
      height: cloth.height,
      detail: 1,
      paint: {
        weave,
        colour: tailored
          ? (u, v) => (garment.pattern === 'solid' ? fabric.shell : garmentColour(garment, u, 0.1 + 0.8 * v, accents))
          : (u, v) => garmentColour(garment, u, v, accents),
        ...(tailored && { marks }),
        ...(crease && { relief: relief(crease) }),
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
    const side = panel.on.endsWith('-right') ? -1 : 1
    return {
      side,
      last: lastFor(garment.hang, side, panel.along[0]!.ease, bootRise(panel), panel.along.at(-1)!.ease),
    }
  }
  const pieces = [
    ...trims3D(garment, read),
    ...trims.flatMap((trim) => {
      if (trim.kind !== 'collar') return []
      const ease = panels.find(({ id }) => id === trim.panels[1])!.along.at(-1)!.ease
      const marks: Mark3D[] = [{ from: [0, 0.8], to: [1, 0.8], stitched: true }]
      const paint = { weave, colour: () => fabric.shell, marks }
      return collar3D(trim.panels.map(read), trim, fitting.figure(garment.hang), ease, paint)
    }),
    ...bootTrims3D(
      garment,
      read,
      (id) => boot(id).last,
      (id) => {
        const { last, side } = boot(id)
        return (point) =>
          fitting
            .weigh()(point, { region: 'foot', side, along: last.local(point).a }, depth)
            .map(({ joint, weight }) => [joint, weight])
      },
    ),
  ]
  for (const { patch, vertices, indices: faces } of pieces) {
    const offset = positions.length / 3
    patches.push(patch)
    details.push(...faces.map((index) => index + offset))
    for (const { point, normal, joints: bound } of vertices) {
      positions.push(point.x, point.y, point.z)
      normals.push(normal.x, normal.y, normal.z)
      for (let slot = 0; slot < 4; slot++) {
        joints.push(bound[slot]?.[0] ?? 0)
        weights.push(bound[slot]?.[1] ?? 0)
      }
    }
  }
  const panelMesh = { positions, normals, joints, weights, indices: grid.indices.slice() }

  const neck = fast && (trunk || sleeved)
  const highNeck = neck && !sleeved && panels.every((panel) => !panel.along.at(-1)?.drop)
  const rounds = band ? 5 : neck ? (highNeck ? 2 : 1) : panels.length > 1 ? 2 : contoured && !skirt ? 3 : 4
  const extraUVs =
    !boots && ((!fast && !support.length) || neck || waist || panels.some(({ on }) => on === 'band'))
      ? refineChords(
          panelMesh,
          fitting.settle(band).poses,
          draped.remap,
          rounds,
          neck
            ? fitting.figure().joint('neck_01').y - (sleeved ? 0.03 : 0.12)
            : waist
              ? fitting.figure().joint('pelvis').y
              : -Infinity,
          { minEdge: band ? 0.001 : skirt ? 0.002 : 0, pad: band ? 0.0055 : pad, preserveClear: loose },
        )
      : []
  const indices = panelMesh.indices.concat(details)

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    weights,
    joints,
    extraUVs,
    coordinates: grid.coordinates,
    // A row gathered to a point, such as the tip of a boot, leaves triangles without area.
    indices: indices.filter((_, i) => {
      const first = i - (i % 3)
      return [0, 1, 2].every((k) => !same(positions, indices[first + k]!, indices[first + ((k + 1) % 3)]!))
    }),
    pins,
    free: draped.remap.flatMap((index, i) => (free.has(index) ? [i] : [])),
    patches,
  }
}
const same = (positions: number[], a: number, b: number) =>
  [0, 1, 2].every((axis) => Math.abs(positions[3 * a + axis]! - positions[3 * b + axis]!) < 1e-6)

/** Contact shadow around a pocket, drawn on the panel beneath it. */
function outline(
  at: readonly [number, number],
  [across, down]: readonly [number, number],
  tilt: number,
  cloth: ClothPanel3D,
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
function relief(height: Crease3D) {
  const columns = 48,
    rows = 160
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
