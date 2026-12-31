// Builds the skinned meshes of everything that moves: tubes, balls, turned pots, scales and cloth.
import type { FigureMesh, TextureSource } from '@automataframework/3d'
import { type Quaternion, type Vector3D, clamp, multiplyQuaternions } from '@automataframework/core'
import { compose, multiply } from '@automataframework/3d/scene'

export type Colour = readonly [number, number, number]
export const hex = (code: string): Colour => [1, 3, 5].map((at) => Number.parseInt(code.slice(at, at + 2), 16)) as never
export const mixed = (from: Colour, to: Colour, share: number) =>
  from.map((value, index) => value + (to[index]! - value) * clamp(share)) as unknown as Colour
export type Joint = { name: string; parent: number; at: readonly [number, number, number] }
/** Which joints pull a point, and how hard. */
export type Pull = readonly (readonly [joint: number, share: number])[]
type Corner = { at: Vector3D; normal: Vector3D; colour: Colour; pull: Pull; uv?: readonly [number, number] }
const v = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
const plus = (a: Vector3D, b: Vector3D, share = 1) => v(a.x + b.x * share, a.y + b.y * share, a.z + b.z * share)
const cross = (a: Vector3D, b: Vector3D) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
export const unit = (a: Vector3D) => {
  const far = Math.hypot(a.x, a.y, a.z) || 1
  return v(a.x / far, a.y / far, a.z / far)
}

export type Look = (across: number, along: number, normal: Vector3D, at: Vector3D) => Colour
const four = (pull: Pull, place: 0 | 1) => Array.from({ length: 4 }, (unused, index) => pull[index]?.[place] ?? 0)
export function shaper() {
  const corners: Corner[] = []
  const indices: number[] = []
  /** A sheet of points, whose face is the side from which columns run right as rows run up. */
  function grid(
    columns: number,
    rows: number,
    point: (column: number, row: number) => Omit<Corner, 'normal'> & { normal?: Vector3D },
    both = false,
  ) {
    const start = corners.length
    const points = Array.from({ length: rows + 1 }, (_, row) =>
      Array.from({ length: columns + 1 }, (none, column) => point(column, row)),
    )
    for (const [row, line] of points.entries())
      for (const [column, one] of line.entries()) {
        const across = plus(line[Math.min(column + 1, columns)]!.at, line[Math.max(column - 1, 0)]!.at, -1)
        const up = plus(points[Math.min(row + 1, rows)]![column]!.at, points[Math.max(row - 1, 0)]![column]!.at, -1)
        corners.push({ ...one, normal: one.normal ?? unit(cross(across, up)) })
      }
    const wide = columns + 1
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const at = start + row * wide + column
        indices.push(at, at + 1, at + wide + 1, at, at + wide + 1, at + wide)
      }
    if (!both) return
    const back = corners.length
    for (const one of corners.slice(start, back))
      corners.push({ ...one, normal: v(-one.normal.x, -one.normal.y, -one.normal.z) })
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const at = back + row * wide + column
        indices.push(at, at + wide + 1, at + 1, at, at + wide, at + wide + 1)
      }
  }
  return {
    grid,
    /** A stretched ball. */
    ball(middle: Vector3D, size: Vector3D, pull: Pull, look: Look, around = 18, up = 12) {
      grid(around, up, (column, row) => {
        const [turn, tilt] = [(column / around) * Math.PI * 2, (row / up) * Math.PI]
        const way = v(Math.sin(tilt) * Math.sin(turn), -Math.cos(tilt), Math.sin(tilt) * Math.cos(turn))
        const at = v(middle.x + way.x * size.x, middle.y + way.y * size.y, middle.z + way.z * size.z)
        const normal = unit(v(way.x / size.x, way.y / size.y, way.z / size.z))
        return { at, normal, pull, colour: look(column / around, row / up, way, at) }
      })
    },
    /** A tube through a list of places, each with a half width in depth and a half height. */
    tube(line: readonly { at: Vector3D; wide: number; high: number; pull: Pull }[], look: Look, around = 14) {
      grid(around, line.length - 1, (column, row) => {
        const { at: middle, wide, high, pull } = line[row]!
        const along = unit(plus(line[Math.min(row + 1, line.length - 1)]!.at, line[Math.max(row - 1, 0)]!.at, -1))
        const side = v(0, 0, 1)
        const out = unit(cross(side, along))
        const turn = (column / around) * Math.PI * 2
        const way = plus(v(0, 0, Math.cos(turn)), out, -Math.sin(turn))
        const at = plus(plus(middle, side, Math.cos(turn) * wide), out, -Math.sin(turn) * high)
        return { at, pull, colour: look(column / around, row / (line.length - 1), way, at) }
      })
    },
    /** Turns an outline round an upright line. */
    pot(
      middle: Vector3D,
      rows: readonly (readonly [up: number, wide: number])[],
      pull: (up: number) => Pull,
      look: Look,
      around = 22,
    ) {
      grid(around, rows.length - 1, (column, row) => {
        const [up, wide] = rows[row]!
        const turn = (column / around) * Math.PI * 2
        const way = v(Math.sin(turn), 0, Math.cos(turn))
        const at = v(middle.x + way.x * wide, middle.y + up, middle.z + way.z * wide)
        return { at, pull: pull(up), colour: look(column / around, row / (rows.length - 1), way, at) }
      })
    },
    /** One overlapping scale: a shield with a ridge, held at its root and lifted at its tip. */
    scale(
      root: Vector3D,
      out: Vector3D,
      way: Vector3D,
      long: number,
      wide: number,
      pull: Pull,
      [base, tip]: readonly [Colour, Colour],
    ) {
      const side = unit(cross(way, out))
      grid(4, 5, (column, row) => {
        const [across, share] = [column / 2 - 1, 1 - row / 5]
        const half =
          wide * (share < 0.55 ? 0.8 + share * 0.36 : Math.sqrt(Math.max(1 - ((share - 0.55) / 0.47) ** 2, 0)))
        const rise = (1 - across * across) * wide * 0.3 + share * long * 0.2 - 0.01
        const at = plus(plus(plus(root, side, -across * half), way, share * long), out, rise)
        const edge = Math.max(Math.abs(across) ** 3, share > 0.85 ? 1 : 0)
        return { at, pull, colour: mixed(mixed(base, tip, share * 1.05), hex('#ffc04a'), edge * 0.7 * share) }
      })
    },
    build(texture?: TextureSource): FigureMesh {
      return {
        kind: 'mesh',
        positions: Float32Array.from(corners.flatMap(({ at }) => [at.x, at.y, at.z])),
        normals: Float32Array.from(corners.flatMap(({ normal }) => [normal.x, normal.y, normal.z])),
        colors: Uint8Array.from(corners.flatMap(({ colour }) => [...colour.map((one) => clamp(one, 0, 255)), 255])),
        joints: Uint16Array.from(corners.flatMap(({ pull }) => four(pull, 0))),
        weights: Float32Array.from(corners.flatMap(({ pull }) => four(pull, 1))),
        indices: Uint32Array.from(indices),
        ...(texture && { uvs: Float32Array.from(corners.flatMap(({ uv = [0, 0] }) => uv)), texture }),
      }
    },
  }
}
export const between = (from: number, to: number, share: number): Pull => [
  [from, 1 - clamp(share)],
  [to, clamp(share)],
]

export const still = { x: 0, y: 0, z: 0, w: 1 }
export const about = (axis: 'x' | 'y' | 'z', angle: number): Quaternion => ({
  x: 0,
  y: 0,
  z: 0,
  w: Math.cos(angle / 2),
  [axis]: Math.sin(angle / 2),
})
/** Turns about X, then Y, then Z. */
export const turned = ([x, y, z]: readonly [number, number, number]) =>
  multiplyQuaternions(multiplyQuaternions(about('z', z), about('y', y)), about('x', x))

export type Matrix = Float32Array<ArrayBuffer>
/** One matrix for each joint, from a turn for each. */
export function posed(
  joints: readonly Joint[],
  root: Matrix,
  turns: readonly Quaternion[],
  sizes: Readonly<Record<number, Vector3D>> = {},
): Matrix[] {
  const made: Matrix[] = []
  for (const [
    index,
    {
      parent,
      at: [x, y, z],
    },
  ] of joints.entries()) {
    const local = multiply(compose(v(x, y, z), turns[index] ?? still, sizes[index]), compose(v(-x, -y, -z)))
    made.push(multiply(parent < 0 ? root : made[parent]!, local))
  }
  return made
}
export const flatten = (matrices: readonly Matrix[]) => ({ matrices: matrices.flatMap((matrix) => Array.from(matrix)) })
export function rigOf(joints: readonly Joint[]) {
  const same = compose(v(0, 0, 0))
  return {
    joints: joints.map(({ name }) => ({
      name,
      parent: -1,
      position3D: v(0, 0, 0),
      rotation3D: still,
      scale3D: v(1, 1, 1),
      inverseBind: same,
      bind: same,
    })),
  }
}
/** A place with its own right, up and towards. */
export function framed(at: Vector3D, right: Vector3D, up: Vector3D, size = 1): Matrix {
  const near = cross(right, up)
  return Float32Array.from([
    right.x * size,
    right.y * size,
    right.z * size,
    0,
    up.x * size,
    up.y * size,
    up.z * size,
    0,
    near.x * size,
    near.y * size,
    near.z * size,
    0,
    at.x,
    at.y,
    at.z,
    1,
  ])
}
