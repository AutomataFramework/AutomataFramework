import { bakedSkySource } from '../../render-graph/surfaces/baked-sky.ts'
import { lobeNames } from '../../materials/material.ts'
import { surfaceFinish, surfaceFinishes } from '../../render-graph/geometry/layers.ts'
import { scene as shader, pond as waterShader } from '../../shaders/forward/physical.ts'
import { paneRegion3D } from '../../surfaces/world.ts'
import { mapRows } from '../../shaders/shared/layout.ts'
import { filmOffset, filmLayout } from '../../shaders/physical/frame/layout.ts'
import { lightingMode, materialOffset } from '../../shaders/physical/lighting/layout.ts'
import { sceneOffset } from '../../shaders/physical/forward/layout.ts'
import { pondRows } from '../../shaders/water/layout.ts'
import { shellCorners } from '../occlusion/corners.ts'
import { irradianceAt, type BuiltMesh, type BuiltScene, type TextureSource } from '../../index.ts'
import { physicalSurface, tintedPicture } from '../materials/file.ts'
import { surfaceData, type PhysicalSettings } from '../../look-engine/surface/settings.ts'
import { packScene3D, sceneVertex, uniforms3D, type Command3D } from '../vertices/vertices.ts'
import { pond3D } from '../../water/pond.ts'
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
  settings: PhysicalSettings,
  neutral: TextureSource,
  low: boolean,
  files?: BuiltScene['surfaces'],
  perPixel = false,
) {
  const corners = shellCorners(meshes)
  const pigments = new Map<string, TextureSource>()
  const solid = meshes.map((mesh): Command3D => {
    const name = mesh.material ?? 'stone'
    const file = files?.materials[name]
    const packed = file && physicalSurface(file, mesh, settings, files?.pictures)
    const { material, data } = packed ?? surfaceData(mesh, settings)
    const maps = packed?.mapped
    if (file?.tintMask && maps?.image) {
      const pigment = pigments.get(name) ?? tintedPicture(maps.image, material.albedo)
      pigments.set(name, pigment)
      maps.image = pigment
    }
    data[sceneOffset.opacity] = 1
    const transmission = 1 - (material.opacity ?? 1)
    if (transmission > 0) {
      data[mapRows.transmission.x] = transmission
      data.set(paneRegion3D(mesh.uv), mapRows.pane.x)
    }
    const vertices = packScene3D(mesh)
    if (file && (file.weather || file.layers?.length || lobeNames.some((lobe) => file[lobe])))
      surfaceFinishes.set(vertices, surfaceFinish(file, mesh, files))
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
      data[sceneOffset.lightingMode] = lightingMode.probes
      if (!perPixel) {
        const pivot = mesh.probePivot3D === 'vertices' || spansTwoMetres(mesh.positions) ? undefined : mesh.probePivot3D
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
    }
    const { texture: image, baked } = material
    const atlas = baked ?? settings.lightmap ?? neutral
    return {
      shader,
      vertices,
      data,
      decal,
      image: maps ? maps.image : image,
      atlas,
      bakedSky: bakedSkySource(mesh, !!(baked ?? settings.lightmap)),
      maps,
      nearest: !!maps && settings.textureFilter === 'nearest',
      blend: transmission > 0,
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
