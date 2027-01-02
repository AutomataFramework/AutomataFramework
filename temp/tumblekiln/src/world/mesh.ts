// Turns sheets and tubes of points into the meshes a hand-made 3D scene takes.
import type { BuiltMesh } from '@automataframework/3d'
import { type Vector3D, clamp } from '@automataframework/core'

export type Point = {
  at: Vector3D
  u: number
  v: number
  sky: number
  normal?: Vector3D
  /** How much sunlit ground and wall it sees, from 0 to 1. Left out, it follows from `sky` and the way it faces. */
  glow?: number
}
const minus = (a: Vector3D, b: Vector3D) => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
})
const crossed = (a: Vector3D, b: Vector3D) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
export function unit(a: Vector3D): Vector3D {
  const far = Math.hypot(a.x, a.y, a.z) || 1
  return { x: a.x / far, y: a.y / far, z: a.z / far }
}

let owners = 1000
export function pack(material: string, triangles: readonly Point[], frames: readonly [Vector3D, Vector3D][]) {
  const count = triangles.length
  const mesh: BuiltMesh = {
    positions: new Float32Array(count * 3),
    normals: new Float32Array(count * 3),
    tangents: new Float32Array(count * 3),
    uv: new Float32Array(count * 2),
    lightmapUV: new Float32Array(count * 2),
    sky: new Uint8Array(count),
    bentNormals: new Int8Array(count * 2),
    material,
    condition: 'pristine',
    owner: owners++,
  }
  for (const [index, { at, u, v, sky, glow }] of triangles.entries()) {
    const [normal, tangent] = frames[index]!
    mesh.positions.set([at.x, at.y, at.z], index * 3)
    mesh.normals.set([normal.x, normal.y, normal.z], index * 3)
    mesh.tangents.set([tangent.x, tangent.y, tangent.z], index * 3)
    mesh.uv.set([u, v], index * 2)
    mesh.sky[index] = Math.round(clamp(sky) * 255)
    const seen = glow ?? sky * (0.62 - normal.y * 0.3)
    mesh.lightmapUV.set([0.01 + clamp(seen) * 0.98, 0.5], index * 2)
  }
  return mesh
}

/**
 * A sheet of points, `columns` across and `rows` up. The texture's U runs along a row and V up a column, and the face
 * is the side from which U runs right as V runs up.
 */
export function sheet(
  material: string,
  columns: number,
  rows: number,
  point: (column: number, row: number) => Point,
  keep: (column: number, row: number) => boolean = () => true,
): BuiltMesh {
  // One more point on every side gives the edges the same normals as the next sheet's.
  const wide = columns + 3
  const points = Array.from({ length: wide * (rows + 3) }, (_, index) =>
    point((index % wide) - 1, Math.floor(index / wide) - 1),
  )
  const get = (column: number, row: number) => points[(row + 1) * wide + column + 1]!
  const frames = new Map<Point, [Vector3D, Vector3D]>()
  function frame(column: number, row: number): [Vector3D, Vector3D] {
    const here = get(column, row)
    const known = frames.get(here)
    if (known) return known
    const across = minus(get(column + 1, row).at, get(column - 1, row).at)
    const up = minus(get(column, row + 1).at, get(column, row - 1).at)
    const made: [Vector3D, Vector3D] = [here.normal ?? unit(crossed(across, up)), unit(across)]
    frames.set(here, made)
    return made
  }
  const triangles: Point[] = []
  const triangleFrames: [Vector3D, Vector3D][] = []
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      if (!keep(column, row)) continue
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        triangles.push(get(column + x, row + y))
        triangleFrames.push(frame(column + x, row + y))
      }
    }
  return pack(material, triangles, triangleFrames)
}

/** Joins meshes of one material, because each mesh costs a draw. */
export function join(meshes: readonly BuiltMesh[]): BuiltMesh {
  const glue = <Values extends Float32Array | Uint8Array | Int8Array>(
    key: 'positions' | 'normals' | 'tangents' | 'uv' | 'lightmapUV' | 'sky' | 'bentNormals',
  ) => {
    const parts = meshes.map((mesh) => mesh[key])
    const all = new (parts[0]!.constructor as new (length: number) => Values)(
      parts.reduce((sum, part) => sum + part.length, 0),
    )
    let from = 0
    for (const part of parts) {
      all.set(part, from)
      from += part.length
    }
    return all
  }
  return {
    ...meshes[0]!,
    positions: glue<Float32Array>('positions'),
    normals: glue<Float32Array>('normals'),
    tangents: glue<Float32Array>('tangents'),
    uv: glue<Float32Array>('uv'),
    lightmapUV: glue<Float32Array>('lightmapUV'),
    sky: glue<Uint8Array>('sky'),
    bentNormals: glue<Int8Array>('bentNormals'),
  }
}
