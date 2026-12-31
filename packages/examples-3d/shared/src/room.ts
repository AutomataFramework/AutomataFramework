import type { BuiltMesh, LinearColour } from '@automataframework/3d'
import type { PointLight } from '@automataframework/3d/look'
import { type surfaceMaterials } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'

export function pointLight(
  position3D: Vector3D,
  lamp: PointLight['lamp'],
  lumens: number,
  range: number,
  colour: LinearColour,
): PointLight {
  return {
    id: '',
    position3D,
    lamp,
    range,
    colour,
    power: { retro: lumens / 1000, physical: lumens },
    axis3D: { x: 0, y: 0, z: 0 },
    cone: { inner: 0, outer: 0 },
    shadow: false,
    reserved: [0, 0],
  }
}

export function roomMesh(material: string, owner: number, vertices: number): BuiltMesh {
  const uv = new Float32Array(2 * vertices)
  return {
    material,
    owner,
    uv,
    lightmapUV: uv,
    positions: new Float32Array(3 * vertices),
    normals: new Float32Array(3 * vertices),
    tangents: new Float32Array(3 * vertices),
    sky: new Uint8Array(vertices),
    bentNormals: new Int8Array(2 * vertices),
  }
}

type Finish = keyof typeof surfaceMaterials
// Keep timber grain in metres even on tall uprights.
export function vintageBox(material: Finish, position3D: Vector3D, size3D: Vector3D, owner: number) {
  const mesh = roomMesh(material, owner, 36)
  mesh.lightmapUV = new Float32Array(72)
  mesh.sky.fill(195)
  const origin = [position3D.x, position3D.y, position3D.z]
  const size = [size3D.x, size3D.y, size3D.z]
  let i = 0
  for (const axis of [0, 1, 2]) {
    const u = axis === 0 ? 2 : 0,
      v = axis === 1 ? 2 : 1
    for (const sign of [-1, 1]) {
      const direction = axis === 2 ? sign : -sign
      const rotate = material === 'wood' && size[u]! > size[v]!
      for (const corner of [0, 1, 3, 0, 3, 2]) {
        const x = corner & 1,
          y = corner >> 1
        mesh.positions[i * 3 + axis] = origin[axis]! + (sign * size[axis]!) / 2
        mesh.positions[i * 3 + u] = origin[u]! + direction * (x - 0.5) * size[u]!
        mesh.positions[i * 3 + v] = origin[v]! + (y - 0.5) * size[v]!
        mesh.normals[i * 3 + axis] = sign
        mesh.tangents[i * 3 + (rotate ? v : u)] = rotate ? 1 : direction
        mesh.uv[i * 2] = rotate ? y * size[v]! : x * size[u]!
        mesh.uv[i * 2 + 1] = rotate ? (1 - x) * size[u]! : y * size[v]!
        mesh.bentNormals[i * 2 + 1] = 127
        i++
      }
    }
  }
  return mesh
}
