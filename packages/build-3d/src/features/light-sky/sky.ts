import { add3D, normalize3D, type Vector3D } from '@automataframework/core'
import type { BuiltScene3D } from '@automataframework/3d/scene'
import { along, vertex3D, type Occlusion3D } from '../light-occlusion/index.ts'

// Eight azimuths per ring, at the midpoints of equal solid-angle bands.
const rays: Vector3D[] = []
for (const y of [0.25, 0.75]) {
  const radius = Math.sqrt(1 - y * y)
  let x = radius,
    z = 0
  for (let index = 0; index < 8; index++) {
    rays.push({ x, y, z })
    ;[x, z] = [(x - z) * Math.SQRT1_2, (z + x) * Math.SQRT1_2]
  }
}
export function skyAt3D(cast: Occlusion3D, position3D: Vector3D) {
  const sum = { x: 0, y: 0, z: 0 }
  let count = 0
  for (const ray of rays)
    if (!cast(position3D, ray)) {
      add3D(sum, ray, sum)
      count++
    }
  const { x, y, z } = count ? normalize3D(sum) : { x: 0, y: 1, z: 0 }
  const scale = 127 / (Math.abs(x) + y + Math.abs(z))
  const bent = z >= 0 ? [x * scale, y * scale] : [Math.sign(x || 1) * (127 - y * scale), 127 - Math.abs(x) * scale]
  return {
    sky: Math.round((count * 255) / rays.length),
    bentNormals: bent.map(Math.round),
  }
}
export function bakeSky(scene: BuiltScene3D, cast: Occlusion3D) {
  const vertices = scene.meshes.reduce((sum, mesh) => sum + mesh.positions.length / 3, 0)
  const sky = new Uint8Array(vertices),
    bentNormals = new Int8Array(vertices * 2)
  let offset = 0
  for (const { positions, normals } of scene.meshes)
    for (let index = 0; index < positions.length; index += 3) {
      const point = vertex3D(positions, index)
      const centre = index - (index % 9)
      // Move off shared edges into this face before offsetting along its normal.
      for (let corner = 0; corner < 9; corner += 3) {
        const target = vertex3D(positions, centre + corner)
        point.x += (target.x - point.x) * 1e-5
        point.y += (target.y - point.y) * 1e-5
        point.z += (target.z - point.z) * 1e-5
      }
      const sample = skyAt3D(cast, along(point, vertex3D(normals, index), 1e-6))
      sky[offset] = sample.sky
      bentNormals.set(sample.bentNormals, offset++ * 2)
    }
  return { sky, bentNormals }
}
