import { add3D, cross, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { BuiltScene } from '@automataframework/3d/scene'
import { along, vertex3D, type Occlusion } from '../occlusion.ts'

const reach = 0.5

function visibility(cast: Occlusion, origin: Vector3D, normal: Vector3D) {
  const up = Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }
  const tangent = normalize3D(cross(normal, up))
  const bitangent = cross(normal, tangent)
  let blocked = 0
  // Eight equally spaced rays tilted out of the face, with a smooth cutoff at half a metre.
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++) {
      if (!x && !y) continue
      const lateral = normalize3D(along(along({ x: 0, y: 0, z: 0 }, tangent, x), bitangent, y))
      const hit = cast(origin, normalize3D(add3D(normal, lateral)), reach)
      if (hit) blocked += (1 - hit.distance / reach) ** 2
    }
  return Math.round(255 * (1 - blocked / 8))
}

export function cornerStream(scene: BuiltScene, cast: Occlusion, count: number) {
  const bytes = new Uint8Array(count)
  let offset = 0
  for (const { positions, normals } of scene.meshes)
    for (let index = 0; index < positions.length; index += 3) {
      const normal = vertex3D(normals, index)
      const point = vertex3D(positions, index)
      const start = index - (index % 9)
      // At a shared edge the adjacent face is at distance zero, outside the ray test.
      let origin = along(point, normal, 0.0001)
      for (let corner = start; corner < start + 9; corner += 3)
        origin = along(origin, subtract3D(vertex3D(positions, corner), point), 0.0001)
      bytes[offset++] = visibility(cast, origin, normal)
    }
  return bytes
}
