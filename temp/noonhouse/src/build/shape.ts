// Solid shapes as loose triangles, with smooth normals and texture coordinates in metres.
import { type Quaternion, type Vector3D, add3D, cross, normalize3D, scale3D, subtract3D } from '@automataframework/core'
import { turned } from './mesh.ts'

type Vertex = {
  point: Vector3D
  normal: Vector3D
  uv: readonly [number, number]
}
/** Every three vertices make a triangle that faces the side it runs counterclockwise on. */
export type Shape = Vertex[]
type Point2D = readonly [number, number]

const at = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
const turnOf = (index: number, sides: number) => (index / sides) * Math.PI * 2

export const move = (shape: Shape, by: Vector3D, turn?: Quaternion, scale = 1): Shape =>
  shape.map(({ point, normal, uv }) => {
    const sized = scale === 1 ? point : scale3D(point, scale)
    return {
      point: add3D(turn ? turned(sized, turn) : sized, by),
      normal: turn ? turned(normal, turn) : normal,
      uv,
    }
  })

function quad(shape: Shape, a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
  shape.push(a, b, c, a, c, d)
}

/** A flat face. The corners run counterclockwise, seen from the front. */
export function flat(corners: readonly Vector3D[]): Shape {
  const [first, second] = corners as [Vector3D, Vector3D]
  const last = corners.at(-1)!
  const across = normalize3D(subtract3D(second, first))
  const normal = normalize3D(cross(across, subtract3D(last, first)))
  const up = cross(normal, across)
  const vertices = corners.map((point): Vertex => ({
    point,
    normal,
    uv: [
      point.x * across.x + point.y * across.y + point.z * across.z,
      point.x * up.x + point.y * up.y + point.z * up.z,
    ],
  }))
  const shape: Shape = []
  for (let index = 2; index < vertices.length; index += 1)
    shape.push(vertices[0]!, vertices[index - 1]!, vertices[index]!)
  return shape
}

/** A box with its long edges cut back, so that every edge catches the light. */
export function box(width: number, height: number, depth: number, cut = 0): Shape {
  const half = [width / 2, height / 2, depth / 2]
  const shape: Shape = []
  const place = (axis: number, sign: number, u: number, v: number) => {
    const values = [0, 0, 0]
    values[axis] = sign * half[axis]!
    values[(axis + 1) % 3] = u
    values[(axis + 2) % 3] = v
    return at(values[0]!, values[1]!, values[2]!)
  }
  for (const axis of [0, 1, 2])
    for (const sign of [-1, 1]) {
      const u = half[(axis + 1) % 3]! - cut
      const v = half[(axis + 2) % 3]! - cut
      const corners = [
        place(axis, sign, -u, -v),
        place(axis, sign, u, -v),
        place(axis, sign, u, v),
        place(axis, sign, -u, v),
      ]
      shape.push(...flat(sign > 0 ? corners : corners.toReversed()))
    }
  if (!cut) return shape
  for (const axis of [0, 1, 2])
    for (const one of [-1, 1])
      for (const two of [-1, 1]) {
        // The strip between the faces of the two other axes.
        const u = half[(axis + 1) % 3]!
        const v = half[(axis + 2) % 3]!
        const long = half[axis]! - cut
        const spot = (along: number, a: number, b: number) => {
          const values = [0, 0, 0]
          values[axis] = along
          values[(axis + 1) % 3] = a
          values[(axis + 2) % 3] = b
          return at(values[0]!, values[1]!, values[2]!)
        }
        const corners = [
          spot(-long, one * u, two * (v - cut)),
          spot(long, one * u, two * (v - cut)),
          spot(long, one * (u - cut), two * v),
          spot(-long, one * (u - cut), two * v),
        ]
        shape.push(...flat(one * two > 0 ? corners.toReversed() : corners))
      }
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const [w, h, d] = half as [number, number, number]
        const corners = [
          at(x * w, y * (h - cut), z * (d - cut)),
          at(x * (w - cut), y * h, z * (d - cut)),
          at(x * (w - cut), y * (h - cut), z * d),
        ]
        shape.push(...flat(x * y * z > 0 ? corners : corners.toReversed()))
      }
  return shape
}

/** The outward normal at each point of a profile. Corners sharper than `crease` degrees stay sharp. */
function profileNormals(profile: readonly Point2D[], crease: number) {
  const faces = profile.slice(1).map(([r, y], index) => {
    const [r0, y0] = profile[index]!
    const long = Math.hypot(r - r0, y - y0) || 1
    return [(y - y0) / long, (r0 - r) / long] as const
  })
  const limit = Math.cos((crease * Math.PI) / 180)
  return faces.map((face, index) =>
    [faces[index - 1], faces[index + 1]].map((next): Point2D => {
      if (!next || face[0] * next[0] + face[1] * next[1] < limit) return face
      const long = Math.hypot(face[0] + next[0], face[1] + next[1]) || 1
      return [(face[0] + next[0]) / long, (face[1] + next[1]) / long]
    }),
  )
}

/** Turns a profile of [radius, height] points round the y axis. List them from the bottom up for an outward face. */
export function lathe(profile: readonly Point2D[], sides = 24, crease = 40, from = 0, to = sides): Shape {
  const shape: Shape = []
  const normals = profileNormals(profile, crease)
  let along = 0
  for (const [index, [low, high]] of normals.entries()) {
    const [r0, y0] = profile[index]!
    const [r1, y1] = profile[index + 1]!
    const next = along + Math.hypot(r1 - r0, y1 - y0)
    const wide = Math.max(r0, r1)
    for (let side = from; side < to; side += 1) {
      const vertex = (step: number, r: number, y: number, [out, up]: Point2D, v: number): Vertex => {
        const angle = turnOf(step, sides)
        return {
          point: at(Math.cos(angle) * r, y, Math.sin(angle) * r),
          normal: at(Math.cos(angle) * out, up, Math.sin(angle) * out),
          uv: [angle * wide, v],
        }
      }
      const a = vertex(side, r0, y0, low!, along)
      const b = vertex(side + 1, r0, y0, low!, along)
      const c = vertex(side + 1, r1, y1, high!, next)
      const d = vertex(side, r1, y1, high!, next)
      if (r0 > 0) shape.push(a, c, b)
      if (r1 > 0) shape.push(a, d, c)
    }
    along = next
  }
  return shape
}

/** A round bar along a path. A closed path joins its ends. */
export function tube(path: readonly Vector3D[], radius: number, sides = 10, closed = false): Shape {
  const shape: Shape = []
  const count = path.length
  const spot = (index: number) => path[closed ? (index + count) % count : Math.min(count - 1, Math.max(0, index))]!
  let side = at(0, 0, 0)
  const rings: Vertex[][] = []
  let along = 0
  const last = closed ? count : count - 1
  for (let index = 0; index <= last; index += 1) {
    const ahead = normalize3D(subtract3D(spot(index + 1), spot(index - 1)))
    const seed = index ? side : Math.abs(ahead.y) > 0.9 ? at(1, 0, 0) : at(0, 1, 0)
    const other = normalize3D(cross(ahead, seed))
    side = normalize3D(cross(other, ahead))
    if (index) along += Math.hypot(...Object.values(subtract3D(spot(index), spot(index - 1))))
    rings.push(
      Array.from({ length: sides + 1 }, (_, step): Vertex => {
        const angle = turnOf(step, sides)
        const normal = add3D(scale3D(side, Math.cos(angle)), scale3D(other, Math.sin(angle)))
        return {
          point: add3D(spot(index), scale3D(normal, radius)),
          normal,
          uv: [along, angle * radius],
        }
      }),
    )
  }
  for (let index = 0; index < last; index += 1)
    for (let step = 0; step < sides; step += 1) {
      const [low, high] = [rings[index]!, rings[index + 1]!]
      quad(shape, low[step]!, low[step + 1]!, high[step + 1]!, high[step]!)
    }
  return shape
}

export const circle = (radius: number, count = 48, from = 0, to = Math.PI * 2): Vector3D[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = from + ((to - from) * index) / (to - from >= Math.PI * 2 ? count : count - 1)
    return at(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
  })

export const ring = (radius: number, thick: number, count = 48, sides = 10) =>
  tube(circle(radius, count), thick, sides, true)

/** A flat outline in x and y, pushed `depth` along z and centred on it. The outline runs counterclockwise and bulges outward. */
export function slab(outline: readonly Point2D[], depth: number): Shape {
  const half = depth / 2
  const front = outline.map(([x, y]) => at(x, y, half))
  const shape = [...flat(front), ...flat(front.map(({ x, y }) => at(x, y, -half)).toReversed())]
  for (const [index, [x, y]] of outline.entries()) {
    const [u, v] = outline[(index + 1) % outline.length]!
    shape.push(...flat([at(x, y, -half), at(u, v, -half), at(u, v, half), at(x, y, half)]))
  }
  return shape
}

/** A strip between two outlines of the same length, such as an arch ring or the wall over an arch. */
export function band(inner: readonly Point2D[], outer: readonly Point2D[], depth: number, front = true): Shape {
  const half = depth / 2
  const shape: Shape = []
  for (let index = 1; index < inner.length; index += 1) {
    const [a, b, c, d] = [inner[index - 1]!, inner[index]!, outer[index]!, outer[index - 1]!]
    const face = (z: number) => [a, d, c, b].map(([x, y]) => at(x, y, z))
    if (front) shape.push(...flat(face(half)), ...flat(face(-half).toReversed()))
    // The underside of the arch, and the outer edge.
    shape.push(...flat([at(...a, half), at(...b, half), at(...b, -half), at(...a, -half)]))
    shape.push(...flat([at(...d, -half), at(...c, -half), at(...c, half), at(...d, half)]))
  }
  return shape
}
