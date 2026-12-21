import { shellCorners } from '../ambient-occlusion/corners.ts'
import { irradianceAt3D, type BuiltMesh3D, type TextureSource3D } from '@automataframework/3d'
import { surfaceData3D, type ModernSettings3D } from '../material-settings/settings.ts'
import { sceneWGSL } from '../pbr-shaders/high.ts'
import { sceneVertex, sceneFragment } from '../pbr-shaders-low/low.ts'
import { sceneLayout3D, packScene3D, uniforms3D, type Command3D } from '../pbr-shaders/vertices.ts'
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
const bayer = '0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5'
const fragment = sceneFragment.replace(
  'void main(){',
  `void main(){
 if(d[9].w<.99){
 const int rank[16]=int[16](${bayer});ivec2 cell=ivec2(gl_FragCoord.xy)&3;
 if(d[9].w*16.<float(rank[cell.x+4*cell.y])+.5)discard;}`,
)
const wgsl = sceneWGSL().replace(
  '@fragment fn fragment(i:Point)->Result{',
  `@fragment fn fragment(i:Point)->Result{
 if(d[9].w<.99){
 let rank=array<i32,16>(${bayer});let cell=vec2i(i.clip.xy)&vec2i(3);
 if(d[9].w*16.<f32(rank[cell.x+4*cell.y])+.5){discard;}}`,
)
const shader = { layout: sceneLayout3D, vertex: sceneVertex, fragment, wgsl }
const waterShader = { ...shader, wgsl: sceneWGSL(true) }
export function sceneCommands3D(
  meshes: readonly BuiltMesh3D[],
  settings: ModernSettings3D,
  neutral: TextureSource3D,
  low: boolean,
) {
  const corners = shellCorners(meshes)
  const solid = meshes.map((mesh): Command3D => {
    const { material, data } = surfaceData3D(mesh, settings)
    data[39] = 1
    const vertices = packScene3D(mesh)
    corners(mesh, data)
    const decal = mesh.material?.startsWith('decal-') ?? false
    data[31] = Number(decal)
    if (mesh.lightmapRegion && material.baked) {
      for (let i = 0; i < mesh.sky.length; i++) {
        vertices[17 * i + 11]! *= 2048 / material.baked.width
        vertices[17 * i + 12]! *= 2048 / material.baked.height
      }
    }
    if (mesh.probePivot3D && settings.lightField) {
      const pivot = mesh.probePivot3D === 'vertices' || spansTwoMetres(mesh.positions) ? undefined : mesh.probePivot3D
      data[23] = 3
      for (let i = 0; i < mesh.sky.length; i++) {
        const j = i * 3
        const normal = { x: mesh.normals[j]!, y: mesh.normals[j + 1]!, z: mesh.normals[j + 2]! }
        const point = pivot ?? { x: mesh.positions[j]!, y: mesh.positions[j + 1]!, z: mesh.positions[j + 2]! }
        const rgb = irradianceAt3D(settings.lightField, point, normal)
        vertices.set(
          rgb.map((value) => value / Math.PI),
          i * 17 + 13,
        )
      }
    }
    const { texture: image, baked, normal } = material
    const atlas = baked ?? settings.lightmap ?? neutral
    return { shader, vertices, data, decal, image, atlas, normal, blend: false }
  })
  const { water } = settings
  if (!water || !low) return solid
  const data = uniforms3D()
  data[39] = 1
  data[24] = 1
  data[22] = 1
  const pond = { shader: waterShader, vertices: pond3D(water), data, atlas: neutral, blend: false }
  return [...solid, pond]
}
export function updatePond3D(draw: Float32Array, film: Float32Array) {
  const left = film[48]!,
    back = film[49]!
  draw.set([film[17]!, film[52]!, film[53]!, film[54]!, film[50]! - left, film[51]! - back], 25)
  draw.set([left, film[31]!, back], 32)
}
