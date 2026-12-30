import { paintedVertices } from '../../geometry/vertex-colour.ts'
import { baseColour, glow, type Material } from '../../materials/material.ts'
import { surfaceMaps } from '../../render-graph/geometry/maps.ts'
import { type BuiltMesh, type TextureSource } from '../../index.ts'
import { surfaceMaterial } from '../../materials/stock.ts'
export function vintageSurface(
  mesh: BuiltMesh,
  file: Material,
  pictures: Readonly<Record<string, TextureSource>> = {},
) {
  const material = {
    ...surfaceMaterial(file.id, mesh.condition),
    colour: baseColour(file),
    roughness: file.roughness,
    metallic: file.metallic,
    bump: file.normalStrength,
    glow: glow(file),
    transparent: file.opacity < 1,
  }
  const vertices = new Float32Array(mesh.sky.length * 17)
  if (mesh.paintedLight) paintedVertices.set(vertices, mesh.paintedLight)
  const centre = { x: 0, y: 0, z: 0 }
  for (let index = 0; index < mesh.sky.length; index++) {
    const start = index * 17,
      position = index * 3,
      uv = index * 2
    vertices.set(mesh.positions.subarray(position, position + 3), start)
    vertices.set(mesh.normals.subarray(position, position + 3), start + 3)
    vertices.set(mesh.tangents.subarray(position, position + 3), start + 6)
    vertices.set(mesh.uv.subarray(uv, uv + 2), start + 9)
    vertices.set(
      [
        mesh.sky[index]! / 255,
        mesh.bentNormals[uv]! / 127,
        mesh.bentNormals[uv + 1]! / 127,
        material.id,
        material.wear,
        mesh.owner,
      ],
      start + 11,
    )
    centre.x += mesh.positions[position]! / mesh.sky.length
    centre.y += mesh.positions[position + 1]! / mesh.sky.length
    centre.z += mesh.positions[position + 2]! / mesh.sky.length
  }
  return { vertices, material, centre, name: mesh.material, maps: surfaceMaps(file, mesh, pictures) }
}
export type Vertices3D = Float32Array<ArrayBuffer>
