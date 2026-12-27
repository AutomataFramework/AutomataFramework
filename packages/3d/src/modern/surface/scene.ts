import { filmOffset, filmLayout } from '../../shaders/modern/frame/layout.ts'
import { lightingMode, materialOffset } from '../../shaders/modern/lighting/layout.ts'
import { sceneOffset } from '../../shaders/modern/forward/layout.ts'
import { pondRows } from '../../shaders/modern/water/layout.ts'
import { shellCorners } from '../occlusion/corners.ts'
import { irradianceAt, type BuiltMesh, type BuiltScene, type TextureSource } from '../../index.ts'
import { physicalSurface } from '../materials/file.ts'
import { surfaceData, type ModernSettings } from '../materials/settings.ts'
import { modernScene as shader, modernPond as waterShader } from '../../shaders/modern/forward/scene.ts'
import { packScene3D, sceneVertex, uniforms3D, type Command3D } from '../pbr/vertices.ts'
import { pond3D } from '../water-low/pond.ts'
function spansTwoMetres(positions: Float32Array) {
  for (let axis = 0; axis < 3; axis++) {
    let low = Infinity,
      high = -Infinity
    for (let i = axis; i < positions.length; i += 3) {
      low = Math.min(low, positions[i]!)
      high = Math.max(high, positions[i]!)
      if (high - low > 2) return true
    }
  }
  return false
}
export function sceneCommands3D(
  meshes: readonly BuiltMesh[],
  settings: ModernSettings,
  neutral: TextureSource,
  low: boolean,
  files?: BuiltScene['surfaces'],
) {
  const corners = shellCorners(meshes)
  const solid = meshes.map((mesh): Command3D => {
    const file = files?.materials[mesh.material ?? 'stone']
    const packed = file && physicalSurface(file, mesh, files?.pictures)
    const { material, data } = packed ?? surfaceData(mesh, settings)
    const maps = packed && 'mapped' in packed ? packed.mapped : undefined
    data[sceneOffset.opacity] = 1
    const vertices = packed?.vertices ?? packScene3D(mesh)
    corners(mesh, data)
    const decal = mesh.material?.startsWith('decal-') ?? false
    data[sceneOffset.decalCutout] = Number(decal)
    if (mesh.lightmapRegion && material.baked) {
      for (let i = 0; i < mesh.sky.length; i++) {
        const offset = i * sceneVertex.stride + sceneVertex.lightmapUV
        vertices[offset]! *= 2048 / material.baked.width
        vertices[offset + 1]! *= 2048 / material.baked.height
      }
    }
    if (mesh.probePivot3D && settings.lightField) {
      const pivot = mesh.probePivot3D === 'vertices' || spansTwoMetres(mesh.positions) ? undefined : mesh.probePivot3D
      data[sceneOffset.lightingMode] = lightingMode.probes
      for (let i = 0; i < mesh.sky.length; i++) {
        const j = i * 3
        const normal = { x: mesh.normals[j]!, y: mesh.normals[j + 1]!, z: mesh.normals[j + 2]! }
        const point = pivot ?? { x: mesh.positions[j]!, y: mesh.positions[j + 1]!, z: mesh.positions[j + 2]! }
        const rgb = irradianceAt(settings.lightField, point, normal)
        vertices.set(
          rgb.map((value) => value / Math.PI),
          i * sceneVertex.stride + sceneVertex.skyOrIrradiance,
        )
      }
    }
    const { texture: image, baked, normal } = material
    const atlas = baked ?? settings.lightmap ?? neutral
    return {
      shader,
      vertices,
      data,
      decal,
      image: maps ? maps.image : image,
      atlas,
      normal,
      maps,
      nearest: !!maps && settings.textureFilter === 'nearest',
      blend: false,
    }
  })
  const { water } = settings
  if (!water || !low) return solid
  const data = uniforms3D()
  data[sceneOffset.opacity] = 1
  data[sceneOffset.pond] = 1
  data[materialOffset.emission] = 1
  const pond = { shader: waterShader, vertices: pond3D(water), data, atlas: neutral, blend: false }
  return [...solid, pond]
}
export function updatePond3D(draw: Float32Array, film: Float32Array) {
  const left = film[filmLayout.waterBounds.x]!,
    back = film[filmLayout.waterBounds.y]!
  draw.set(
    [
      film[filmOffset.time]!,
      film[filmLayout.water.x]!,
      film[filmLayout.water.y]!,
      film[filmLayout.water.z]!,
      film[filmLayout.waterBounds.z]! - left,
      film[filmLayout.waterBounds.w]! - back,
    ],
    pondRows.flow.y,
  )
  draw.set([left, film[filmOffset.waterHeight]!, back], pondRows.origin.x)
}
