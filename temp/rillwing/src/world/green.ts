// Cottonwoods on the banks, scrub on the rims, boulders in the water, and the nest.
import type { BuiltMesh } from '@automataframework/3d'
import { type Vector3D, seededRandom } from '@automataframework/core'
import {
  canyonLength,
  carved,
  groundAt,
  halfWidth,
  nest3D,
  place3D,
  rimHeight,
  riverHalf,
  stones,
  wallAt,
} from '../canyon.ts'
import { type Point, join, pack, sheet, unit } from './mesh.ts'

const random = seededRandom(4021)
const between = (low: number, high: number) => low + random() * (high - low)
const plus = (a: Vector3D, b: Vector3D, share = 1) => ({
  x: a.x + b.x * share,
  y: a.y + b.y * share,
  z: a.z + b.z * share,
})

/** Crossed cards of leaves over a round crown. Their light comes from the crown's shape, so it reads as one mass. */
function crown(centre: Vector3D, wide: number, high: number, cards: number, card: number): BuiltMesh {
  const points: Point[] = []
  const frames: [Vector3D, Vector3D][] = []
  for (let index = 0; index < cards; index++) {
    const out = unit({
      x: between(-1, 1),
      y: between(-0.75, 1),
      z: between(-1, 1),
    })
    const far = 0.45 + 0.5 * Math.sqrt(random())
    const at = {
      x: centre.x + out.x * wide * far,
      y: centre.y + out.y * high * far,
      z: centre.z + out.z * wide * far,
    }
    const across = unit({
      x: between(-1, 1),
      y: between(-0.35, 0.35),
      z: between(-1, 1),
    })
    const up = unit({ x: between(-0.6, 0.6), y: 1, z: between(-0.6, 0.6) })
    const size = card * between(0.75, 1.25)
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => plus(plus(at, across, x! * size), up, y! * size))
    const face = unit({
      x: across.y * up.z - across.z * up.y,
      y: across.z * up.x - across.x * up.z,
      z: across.x * up.y - across.y * up.x,
    })
    // Two sides, because the back of a triangle is not drawn. Each leans a little towards its own viewer.
    for (const [side, order] of [
      [1, [0, 1, 2, 0, 2, 3]],
      [-1, [0, 2, 1, 0, 3, 2]],
    ] as const)
      for (const corner of order) {
        const place = corners[corner]!
        const round = unit({ x: place.x - centre.x, y: place.y - centre.y + high * 0.95, z: place.z - centre.z })
        points.push({
          at: place,
          u: corner === 1 || corner === 2 ? 1 : 0,
          v: corner > 1 ? 1 : 0,
          sky: 0.45 + far * 0.35 + out.y * 0.2,
        })
        frames.push([unit(plus(round, face, side * 1.1)), across])
      }
  }
  return pack('decal-leaf', points, frames)
}
function trunk(foot: Vector3D, top: Vector3D, wide: number): BuiltMesh {
  return sheet('bark', 7, 3, (column, row) => {
    const share = Math.max(row, 0) / 3
    const angle = (column / 7) * Math.PI * 2
    const thick = wide * (1.5 - share * 0.95)
    return {
      at: {
        x: foot.x + (top.x - foot.x) * share + Math.sin(angle) * thick,
        y: foot.y + (top.y - foot.y) * share,
        z: foot.z + (top.z - foot.z) * share + Math.cos(angle) * thick,
      },
      u: column / 7,
      v: share,
      sky: 0.6,
    }
  })
}
function boulder(at: Vector3D, wide: number, high: number): BuiltMesh {
  const [a, b, c] = [between(0, 6), between(0, 6), between(0, 6)]
  return sheet('strata', 12, 7, (column, row): Point => {
    const angle = (column / 12) * Math.PI * 2
    const tilt = ((row / 7) * 0.98 + 0.01) * Math.PI
    const lump =
      1 + 0.17 * Math.sin(angle * 2 + a) + 0.12 * Math.sin(tilt * 4 + b) + 0.1 * Math.sin(angle * 5 + tilt * 3 + c)
    return {
      at: {
        x: at.x + Math.sin(tilt) * Math.sin(angle) * wide * lump,
        y: at.y - Math.cos(tilt) * high * lump,
        z: at.z + Math.sin(tilt) * Math.cos(angle) * wide * lump * 0.85,
      },
      u: (column / 12) * 0.06 + a,
      v: 0.12 + b * 0.09 + (row / 7) * 0.05,
      sky: 0.45 + 0.07 * row,
    }
  })
}

function nest(): BuiltMesh[] {
  const twigs = sheet('straw', 26, 9, (column, row): Point => {
    const angle = (column / 26) * Math.PI * 2
    const tilt = (row / 9) * Math.PI * 1.25 - 0.35
    const scruff = 1 + 0.09 * Math.sin(column * 7.3 + row * 5.1) + 0.06 * Math.sin(column * 3.1 - row * 2.7)
    const far = 1.55 + Math.sin(tilt) * 0.55 * scruff
    return {
      at: {
        x: nest3D.x + Math.sin(angle) * far,
        y: nest3D.y + 0.18 - Math.cos(tilt) * 0.5 * scruff,
        z: nest3D.z + Math.cos(angle) * far,
      },
      u: column / 6,
      v: row / 5,
      sky: 0.9,
    }
  })
  const bed = sheet('straw', 26, 3, (column, row): Point => {
    const angle = (-column / 26) * Math.PI * 2
    const far = 1.75 * (1 - Math.max(0, row) / 3)
    return {
      at: {
        x: nest3D.x + Math.sin(angle) * far,
        y: nest3D.y + 0.05 - (1 - far / 1.75) * 0.2,
        z: nest3D.z + Math.cos(angle) * far,
      },
      u: Math.sin(angle) * far,
      v: Math.cos(angle) * far,
      sky: 0.7,
      normal: { x: 0, y: 1, z: 0 },
    }
  })
  // Loose ends that stick out all round.
  const ends: Point[] = []
  const frames: [Vector3D, Vector3D][] = []
  for (let index = 0; index < 130; index++) {
    const angle = random() * Math.PI * 2
    const far = between(1.35, 2.05)
    const from = {
      x: nest3D.x + Math.sin(angle) * far,
      y: nest3D.y + between(0.02, 0.62),
      z: nest3D.z + Math.cos(angle) * far,
    }
    const turn = angle + (random() < 0.5 ? 1 : -1) * between(0.9, 1.5)
    const long = between(0.5, 1.15)
    const to = {
      x: from.x + Math.sin(turn) * long,
      y: from.y + between(-0.12, 0.3),
      z: from.z + Math.cos(turn) * long,
    }
    const out = { x: Math.sin(angle), y: 0.6, z: Math.cos(angle) }
    const thick = between(0.018, 0.034)
    for (const [place, lift] of [
      [from, thick],
      [from, -thick],
      [to, 0],
      [from, -thick],
      [from, thick],
      [to, 0],
    ] as const) {
      ends.push({
        at: { ...place, y: place.y + lift },
        u: index * 0.37,
        v: lift * 4,
        sky: 0.9,
      })
      frames.push([unit(out), { x: Math.cos(angle), y: 0, z: -Math.sin(angle) }])
    }
  }
  return [twigs, bed, pack('straw', ends, frames)]
}

export function greenMeshes(): BuiltMesh[] {
  const leaves: BuiltMesh[] = []
  const barks: BuiltMesh[] = []
  const rocks: BuiltMesh[] = []
  for (let s = 20; s < canyonLength - 12; s += between(3, 9)) {
    if (carved(s) > 0.25) continue
    const side = random() < 0.5 ? -1 : 1
    const [river, foot] = [riverHalf(s), halfWidth(s)]
    const d = side * (river + (foot - river) * between(0.3, 0.85))
    const y = groundAt(s, d)
    if (y < 0.5) continue
    const at = place3D(s, d, y)
    if (stones.flat().some(({ from, wide }) => Math.hypot(from.x - at.x, from.z - at.z) < wide + 3)) continue
    if (random() < 0.52) {
      const tall = between(4.2, 7.2)
      const top = {
        x: at.x + between(-0.8, 0.8),
        y: y + tall * 0.62,
        z: at.z + between(-0.8, 0.8),
      }
      barks.push(trunk({ ...at, y: y - 0.4 }, top, 0.17))
      leaves.push(crown({ ...top, y: y + tall * 0.72 }, tall * 0.36, tall * 0.36, 46, tall * 0.135))
    } else leaves.push(crown({ ...at, y: y + 0.35 }, between(0.8, 1.5), 0.9, 14, 0.55))
  }
  for (let s = 20; s < canyonLength - 10; s += between(5, 13)) {
    const side = random() < 0.5 ? -1 : 1
    const top = rimHeight(s, side)
    const at = place3D(s, side * (wallAt(side, s, top) + between(1.5, 16)), top + 0.6)
    leaves.push(crown(at, between(0.9, 1.9), between(0.8, 1.5), 16, 0.7))
  }
  for (let s = 24; s < canyonLength - 10; s += between(2.5, 11)) {
    const side = random() < 0.5 ? -1 : 1
    const edge = riverHalf(s) * (1 - carved(s) * 0.12)
    const d = side * edge * between(0.82, 1.35)
    const wide = between(0.5, 1.7)
    rocks.push(boulder(place3D(s, d, Math.max(groundAt(s, d), -0.4) + wide * 0.1), wide, wide * between(0.55, 0.85)))
  }
  const top = { ...nest3D, y: nest3D.y - 5 }
  // The nest's own small tree leans out behind it.
  const lean = { x: nest3D.x + 1.6, y: nest3D.y + 3.4, z: nest3D.z - 2.6 }
  barks.push(trunk({ x: top.x + 0.6, y: top.y + 3, z: top.z - 1.4 }, lean, 0.2))
  leaves.push(crown({ ...lean, y: lean.y + 0.6 }, 2.5, 1.5, 70, 0.62))
  for (let tuft = 0; tuft < 17; tuft++) {
    const angle = between(0, Math.PI * 2)
    const far = between(2.9, 5.3)
    const at = {
      x: nest3D.x + Math.sin(angle) * far,
      y: nest3D.y - 0.1 - far * far * 0.045,
      z: nest3D.z + Math.cos(angle) * far,
    }
    if (tuft % 3) leaves.push(crown(at, between(0.3, 0.6), 0.35, 12, 0.26))
    else rocks.push(boulder(at, between(0.25, 0.5), 0.24))
  }
  return [join(leaves), join(barks), join(rocks), ...nest()]
}
