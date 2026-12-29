import {
  scale3D,
  add3D,
  angleOf,
  arcCosine,
  clamp,
  cosine,
  cross,
  dot,
  length3D,
  normalize3D,
  sine,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import type { Appearance } from '../recipe/schema.ts'
import type { BodyMesh, surface } from '../garment-cut/garment-fit.ts'
import { smoothNormals3D } from '../body/body.ts'
import { mannequin3D, type Mannequin3D } from '../garment-form/mannequin.ts'
import { smooth } from '../cloth/tube.ts'
import { noise } from '../garment-detail/weave.ts'
import type { GarmentSupports } from '../garment-contact/worn.ts'
import { clearPoint } from '../garment-support/support.ts'
import { bend, fullness, press } from './contact.ts'
import { cap3D, facing3D, hairline3D, scalp3D } from './scalp.ts'
import { cardStrip, lashes3D } from '../hair-cards/lashes.ts'
import { lashTuft, scalpBand, solidTufts, tufts, wispTuft } from './texture.ts'

const spine = 12
const across = [-1, 0, 1]
type Lock = {
  away: number
  start: number
  stop: number
  width: number
  lift: number
  wave: number
  phase: number
  flick: number
  tuft: number
  lining: boolean
}

const random = (index: number, salt: number) => noise(index * 1.37 + salt * 17.3, salt * 5.1 + 0.5)

const between = (from: Vector3D, to: Vector3D, t: number) => {
  const angle = arcCosine(clamp(dot(from, to), -1, 1))
  if (angle < 1e-6) return from
  return normalize3D(add3D(scale3D(from, sine((1 - t) * angle)), scale3D(to, sine(t * angle))))
}

const spread = (i: number, count: number, jitter: number) => -Math.PI + (2 * Math.PI * (i + 0.5 + jitter)) / count

/**
 * Cover the scalp, line it, then lay the main mass and a broken outer layer along the recipe's guide.
 * @param body - Body mesh supplying the head shape.
 * @param hair - Hairstyle and fit controls.
 */
export function buildHair(
  body: BodyMesh,
  hair: Appearance['hair'],
): ReturnType<typeof surface> & {
  strandIds: Uint16Array
  strandArc: Float32Array
  rigid: number[]
  layers: { layer: number; afterFinish: boolean; indices: number[] }[]
} {
  return fitHair3D(body, hair, mannequin3D(body), false)
}

export function fitHair3D(
  body: BodyMesh,
  hair: Appearance['hair'],
  figure: Mannequin3D,
  lashes = true,
  garments?: GarmentSupports,
) {
  const { collars = [], hat } = garments ?? {}
  const scalp = scalp3D(body)
  const { center, radius, height, crown } = scalp
  const { lift = 0.12, wave = 0.2, flick = 0.1, sweep = 0, shag = 0.2 } = hair
  const cap = cap3D(scalp, 0.004)
  if (hat) cap.points = cap.points.map((point) => press(scalp, hat, point, 0))
  const positions = cap.points.flatMap(({ x, y, z }) => [x, y, z])
  const { coordinates, indices } = cap
  const normals = Array.from(smoothNormals3D(new Float32Array(positions), indices))
  const rigid = cap.points.map((_, i) => i)
  let halfWidth = 0
  const strips: { start: number; rows: number; source: number | undefined }[] = []
  const pins: number[] = []
  const layers: { layer: number; afterFinish: boolean; indices: number[] }[] = []
  let first = 0
  function finishLayer(layer: number) {
    layers.push({ layer, afterFinish: layer > 0, indices: indices.slice(first) })
    first = indices.length
  }

  function guide(turn: number) {
    const at = clamp(Math.abs(turn) / Math.PI)
    let i = 1
    while (i < hair.guide.length - 1 && hair.guide[i]![0] < at) i++
    const [from, narrow, short] = hair.guide[i - 1]!,
      [to, wide, long] = hair.guide[i]!
    const share = smooth((at - from) / (to - from || 1))
    return { width: narrow + (wide - narrow) * share, drop: short + (long - short) * share }
  }
  /** Push a point off the skull, ears, neck and shoulders. */
  function clear(point: Vector3D, gap: number) {
    const delta = subtract3D(point, center)
    const distance = length3D(delta)
    const direction = scale3D(delta, 1 / (distance || 1))
    const skin = scalp.bulk(direction) + gap
    const outside = distance < skin ? scalp.at(direction, skin) : point
    if (outside.y > figure.neck + 0.055) return outside
    const { side, turn } = figure.heading(outside)
    const flat = Math.sqrt((outside.x - figure.axis.x) ** 2 + (outside.z - figure.axis.z) ** 2)
    const girth = figure.girth(outside.y, turn) + 0.03
    return flat < girth ? add3D({ ...figure.axis, y: outside.y }, scale3D(side, girth)) : outside
  }
  function strip(path: Vector3D[], widthAt: (t: number) => number, tuft: number, gap: number, source?: number) {
    if (collars.length) bend(path, collars, gap)
    const start = positions.length / 3
    strips.push({ start, rows: path.length, source })
    if (source === undefined) pins.push(...across.map((_, i) => start + i))
    for (const [row, point] of path.entries()) {
      const t = row / (path.length - 1)
      const along = subtract3D(path[Math.min(row + 1, path.length - 1)]!, path[Math.max(row - 1, 0)]!)
      const out = normalize3D(subtract3D(point, { ...center, y: Math.min(center.y, point.y + 0.25 * radius) }))
      const beside = normalize3D(cross(along, out))
      const face = normalize3D(cross(beside, along))
      let width = widthAt(t)
      let ridge = width
      if (hat) {
        const free = fullness(scalp, hat, point)
        width *= 0.7 + 0.3 * free
        ridge = width * (0.3 + 0.7 * free)
      }
      halfWidth = Math.max(halfWidth, width)
      for (const u of across) {
        // Fold the card along its spine so it keeps a silhouette edge-on.
        const raised = add3D(add3D(point, scale3D(beside, width * u)), scale3D(face, ridge * (0.23 - 0.48 * u * u)))
        const outside = clearPoint(clear(raised, gap), collars, gap)
        const { x, y, z } = hat ? press(scalp, hat, outside, Math.abs(u) * 0.002) : outside
        const normal = normalize3D(add3D(add3D(face, scale3D(out, 0.5)), scale3D(beside, 0.95 * u)))
        positions.push(x, y, z)
        normals.push(normal.x, normal.y, normal.z)
        coordinates.push((tuft + 0.04 + 0.92 * ((u + 1) / 2)) / tufts, scalpBand * (0.01 + 0.97 * t))
      }
    }
    cardStrip(indices, start, path.length, across.length)
  }
  const parting = 0.62 * hair.part
  const opening = 1.15 * sweep
  const front = facing3D(parting, hairline3D(parting) + 0.08)
  const top = facing3D(hair.part < 0 ? -1.35 : 1.35, Math.PI / 2 - 0.3 * Math.abs(hair.part))
  // A swept parting lies flat, while a tousled one keeps its height.
  const flatness = 0.65 * smooth(sweep / 0.5)
  const rooted = (t: number) => smooth((1.05 - t) / 0.45) * (1 - flatness * (1 - smooth(t / 0.3)))
  /** Elevation at which a lock of this width has fallen `drop` head heights below the crown. */
  function riseOf(width: number, drop: number) {
    const fall = (crown - height * drop - center.y) / radius
    return angleOf(fall, Math.max(0.2, width * (fall > 0 ? Math.sqrt(Math.max(0.04, 1 - fall * fall)) : 1)))
  }
  /** Comb one lock from the parting to its place on the guide. */
  function lay({ away, stop, start, width, lift: high, wave: curl, phase, flick: turned, tuft, lining }: Lock) {
    // Turn away from the parting so the forehead opens beneath it.
    const end = parting + (away < 0 ? -1 : 1) * (opening + Math.abs(away) * (1 - opening / Math.PI))
    const facing = angleOf(sine(end), cosine(end))
    const { width: girth, drop } = guide(facing)
    const rise = riseOf(girth, drop) + (lining ? 0.13 : 0)
    const target = facing3D(end, lining && cosine(end) > 0.1 ? Math.max(rise, hairline3D(end) + 0.03) : rise)
    const root = between(front, top, smooth(Math.abs(away) / 1.7))
    const path = Array.from({ length: spine }, (_, i) => {
      const s = i / (spine - 1)
      const t = start + (stop - start) * s
      const direction = between(root, target, t)
      const flat = Math.sqrt(direction.x * direction.x + direction.z * direction.z)
      const hugging =
        scalp.skull(direction) + radius * high * rooted(t) * (0.3 + 0.7 * smooth((direction.y + 0.1) / 0.75))
      // Below the widest part of the head the hair hangs from the guide instead of hugging the skull.
      const hanging = Math.max(hugging, (girth * (lining ? 0.94 : 1) * radius) / Math.max(flat, 0.35))
      const distance = hugging + (hanging - hugging) * smooth((0.3 - direction.y) / 0.55)
      const side = normalize3D(cross(target, root))
      const sway = radius * curl * sine(2 * Math.PI * (0.9 * s + phase)) * s * 0.34
      const kick = radius * turned * s * s * s
      return add3D(scalp.at(direction, distance + kick + 0.006), scale3D(side, sway))
    })
    const full = width * radius
    const tip = lining ? 0.9 : hair.taper
    strip(
      path,
      (t) => {
        const last = clamp((t - 0.5) / 0.5)
        return full * (0.45 + 0.55 * smooth(t / 0.35)) * (1 - tip * last * last * last)
      },
      tuft,
      0.005,
    )
  }
  const locks = hair.locks
  // Line the scalp with broad dark strips before any styling.
  for (let i = 0; i < 16; i++)
    lay({
      away: spread(i, 16, 0),
      start: 0,
      stop: 1,
      width: 0.3,
      lift: 0.3 * lift,
      wave: 0,
      phase: 0,
      flick: -0.4 * flick,
      tuft: i % 2,
      lining: true,
    })
  const outerLocks: number[] = []
  for (const layer of [1, 2]) {
    for (let i = 0; i < locks; i++) {
      const index = i + layer * 100
      const outer = layer === 2
      const startVertex = positions.length / 3
      const away = spread(i, locks, (outer ? 0.5 : 0) + 0.7 * (random(index, 1) - 0.5))
      lay({
        away: angleOf(sine(away), cosine(away)),
        start: outer ? 0.05 + 0.3 * random(index, 3) : 0.02,
        stop: 1 - (outer ? shag : 0.08) * random(index, 2),
        width: (5.6 / locks) * (outer ? 0.72 : 1) * (0.8 + 0.5 * random(index, 5)),
        lift: lift * (outer ? 1.15 : 0.85) * (0.75 + 0.5 * random(index, 6)),
        wave: wave * (0.5 + random(index, 7)),
        phase: random(index, 8),
        flick: flick * (outer ? 0.4 + 1.2 * random(index, 9) : -0.6),
        tuft: 2 + Math.floor(random(index, 10) * (solidTufts - 2.01)),
        lining: false,
      })
      if (outer && positions.length / 3 > startVertex) outerLocks.push(startVertex)
    }
  }
  for (const [index, piece] of (hair.pieces ?? []).entries()) {
    const path = Array.from({ length: spine }, (_, i) => {
      const t = i / (spine - 1),
        rest = 1 - t
      const blend = [rest * rest * rest, 3 * t * rest * rest, 3 * t * t * rest, t * t * t]
      const [x, y, z] = [0, 1, 2].map((axis) =>
        piece.guide.reduce((sum, point, k) => sum + point[axis]! * blend[k]!, 0),
      ) as [number, number, number]
      return { x: center.x + radius * x, y: crown - height * y, z: center.z + radius * z }
    })
    const full = (piece.width / 2) * radius
    strip(
      path,
      (t) => full * (0.5 + 0.5 * smooth(t / 0.25)) * (1 - hair.taper * t * t * t),
      2 + (index % (solidTufts - 2)),
      0.006,
    )
  }
  finishLayer(cap.layer)
  const solidVertices = positions.length / 3
  // Follow the folded ridge of ten outer locks, lifting only the last few millimetres.
  const wisps = Math.min(10, outerLocks.length)
  for (let i = 0; i < wisps; i++) {
    const source = outerLocks[Math.floor((i * outerLocks.length) / wisps)]! + 8 * across.length
    const path = [0, 1, 2].map((step) => {
      const at = (source + step * across.length + 1) * 3
      const point = { x: positions[at]!, y: positions[at + 1]!, z: positions[at + 2]! }
      return add3D(point, scale3D(normalize3D(subtract3D(point, center)), 0.0013 * step))
    })
    strip(path, (t) => radius * 0.042 * (1 - 0.65 * t), wispTuft, 0.007, source)
  }
  finishLayer(1)
  if (lashes)
    lashes3D(
      body,
      (point, normal, u, v) => {
        rigid.push(positions.length / 3)
        positions.push(point.x, point.y, point.z)
        normals.push(normal.x, normal.y, normal.z)
        coordinates.push((lashTuft + 0.04 + 0.92 * u) / tufts, scalpBand * (0.01 + 0.97 * v))
      },
      (rows, columns) => {
        cardStrip(indices, positions.length / 3 - rows * columns, rows, columns)
        finishLayer(layers.length)
      },
    )
  const count = positions.length / 3
  const fitted = new Float32Array(positions)
  const strandIds = new Uint16Array(count).fill(0xffff)
  const strandArc = new Float32Array(count)
  for (const [id, { start, rows, source }] of strips.entries()) {
    if (source !== undefined) {
      const end = source + rows * across.length
      strandIds.copyWithin(start, source, end)
      strandArc.copyWithin(start, source, end)
      continue
    }
    let previous: Vector3D | undefined
    let arc = 0
    for (let row = 0; row < rows; row++) {
      const rowStart = start + row * across.length
      const mean = (axis: number) =>
        across.reduce((sum, _, i) => sum + fitted[(rowStart + i) * 3 + axis]!, 0) / across.length
      const point = { x: mean(0), y: mean(1), z: mean(2) }
      if (previous) arc += length3D(subtract3D(point, previous))
      previous = point
      strandIds.fill(id, rowStart, rowStart + across.length)
      strandArc.fill(arc, rowStart, rowStart + across.length)
    }
  }
  return {
    scalp: { center, radius, halfWidth },
    capVertices: cap.points.length,
    ...(garments && { supports: garments }),
    strandArc,
    strandIds,
    positions: fitted,
    normals: new Float32Array(normals),
    indices,
    coordinates,
    joints: Array.from({ length: count }, () => [scalp.head, 0, 0, 0]).flat(),
    weights: Array.from({ length: count }, () => [1, 0, 0, 0]).flat(),
    pins,
    solidVertices,
    rigid,
    layers,
  }
}
