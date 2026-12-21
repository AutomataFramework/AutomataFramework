import type { BuiltMesh3D, TextureSource3D } from '@automataframework/3d'
import { surfaceData3D, type ModernSettings3D } from '../material-settings/settings.ts'
import { sceneWGSL } from '../pbr-shaders/high.ts'
import { sceneVertex, sceneFragment } from '../pbr-shaders-low/low.ts'
import { sceneLayout3D, packScene3D, uniforms3D, type Command3D } from '../pbr-shaders/vertices.ts'
import { pond3D } from '../water-low/pond.ts'
const shader = { layout: sceneLayout3D, vertex: sceneVertex, fragment: sceneFragment, wgsl: sceneWGSL() }
const waterShader = { ...shader, wgsl: sceneWGSL(true) }
export function sceneCommands3D(
  meshes: readonly BuiltMesh3D[],
  settings: ModernSettings3D,
  neutral: TextureSource3D,
  low: boolean,
) {
  const solid = meshes.map((mesh): Command3D => {
    const { material, data } = surfaceData3D(mesh, settings)
    return {
      shader,
      vertices: packScene3D(mesh),
      data,
      image: material.texture,
      atlas: material.baked ?? settings.lightmap ?? neutral,
      normal: material.normal,
      blend: false,
    }
  })
  const { water } = settings
  if (!water || !low) return solid
  const data = uniforms3D()
  data.set([1, 0, ...(water.flow ?? [0.1, 0.04]), water.depth ?? 0.6], 24)
  const [left, back, right, front] = water.bounds
  data.set([right - left, front - back], 29)
  data[22] = 1
  const pond = { shader: waterShader, vertices: pond3D(water), data, atlas: neutral, blend: false }
  return [...solid, pond]
}
