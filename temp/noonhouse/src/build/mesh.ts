// Turns loose shapes into what the two kinds of drawing need.
import {
  type Quaternion,
  type Vector3D,
  cross,
  dot,
  multiplyQuaternions,
  normalize3D,
  scale3D,
  subtract3D,
} from '@automataframework/core'
import type { BuiltMesh } from '@automataframework/3d'
import type { Shape } from './shape.ts'

export const facing = (degrees: number): Quaternion => spin({ x: 0, y: 1, z: 0 }, degrees)
export function spin(axis3D: Vector3D, degrees: number): Quaternion {
  const half = (degrees * Math.PI) / 360
  return { ...scale3D(axis3D, Math.sin(half)), w: Math.cos(half) }
}
export const turns = (...all: Quaternion[]) => all.reduce((one, next) => multiplyQuaternions(one, next))
export function turned(point: Vector3D, { x, y, z, w }: Quaternion): Vector3D {
  const axis = { x, y, z }
  const twice = scale3D(cross(axis, point), 2)
  const last = cross(axis, twice)
  return {
    x: point.x + w * twice.x + last.x,
    y: point.y + w * twice.y + last.y,
    z: point.z + w * twice.z + last.z,
  }
}

/** Furniture that never moves. It is lit from the baked light around `centre`, or point by point when it is large. */
export function built(material: string, owner: number, shape: Shape, centre?: Vector3D): BuiltMesh {
  const count = shape.length
  const mesh: BuiltMesh = {
    material,
    owner,
    positions: new Float32Array(count * 3),
    normals: new Float32Array(count * 3),
    tangents: new Float32Array(count * 3),
    uv: new Float32Array(count * 2),
    lightmapUV: new Float32Array(count * 2),
    sky: new Uint8Array(count).fill(120),
    bentNormals: new Int8Array(count * 2),
    condition: 'pristine',
    probePivot3D: centre ?? 'vertices',
  }
  for (const [index, { point, normal, uv }] of shape.entries()) {
    const corner = index - (index % 3)
    const [a, b, c] = [shape[corner]!, shape[corner + 1]!, shape[corner + 2]!]
    const one = subtract3D(b.point, a.point)
    const two = subtract3D(c.point, a.point)
    const high = c.uv[1] - a.uv[1]
    const low = b.uv[1] - a.uv[1]
    const turn = (b.uv[0] - a.uv[0]) * high - (c.uv[0] - a.uv[0]) * low
    const way = subtract3D(scale3D(one, high), scale3D(two, low))
    const flat = subtract3D(way, scale3D(normal, dot(way, normal)))
    const tangent = dot(flat, flat) > 1e-12 ? normalize3D(scale3D(flat, turn < 0 ? -1 : 1)) : { x: 1, y: 0, z: 0 }
    mesh.positions.set([point.x, point.y, point.z], index * 3)
    mesh.normals.set([normal.x, normal.y, normal.z], index * 3)
    mesh.tangents.set([tangent.x, tangent.y, tangent.z], index * 3)
    mesh.uv.set(uv, index * 2)
    mesh.bentNormals[index * 2 + 1] = 127
  }
  return mesh
}
