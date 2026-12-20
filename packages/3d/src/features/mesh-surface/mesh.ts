import { modernGLSL, modernWGSL } from '../light-shaders/modern.ts'
import { retroGLSL, retroWGSL } from '../light-shaders/retro.ts'
import { skinGLSL, skinWGSL, skinInputs, attributes3D } from '../skin-shaders/skin.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import { type Model3D, vertices3D } from '../gltf-meshes/model.ts'
import { type Surface3D, place3D } from '../surfaces/surfaces.ts'
import { type GraphicsBackend3D, type ProgramSource3D } from '../backend/backend.ts'

function source(skinned: boolean): ProgramSource3D {
  return {
    skinned,
    pass: 'mesh',
    vertex: `${skinned ? skinGLSL : ''}
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 uniform vec4 data[16];
 layout(location=2) in vec2 coordinates;
 layout(location=3) in vec3 tint;
 out vec2 uv; out vec3 factor;
 out vec3 direction,world;
 void main(){
 ${skinned ? 'mat4 skin=skinMatrix(joints,weights);' : ''}
 uv=coordinates;factor=tint;
 world=(mat4(data[10],data[11],data[12],data[13])*${skinned ? 'skin*' : ''}vec4(position,1.)).xyz;
 gl_Position=mat4(data[0],data[1],data[2],data[3])*${skinned ? 'skin*' : ''}vec4(position,1.);
 direction=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*${skinned ? 'normalize(mat3(skin)*normal)' : 'normal'};
 }`,
    fragment: `
 uniform vec4 data[16];
 uniform sampler2D image; in vec2 uv; in vec3 factor;
 ${retroGLSL}
 ${modernGLSL}
 in vec3 direction,world;
 layout(location=0) out vec4 colour;
 layout(location=1) out uint owner;
 void main(){
 vec3 base=data[8].rgb*factor*texture(image,uv).rgb;
 if(mode==1)colour=modernLit(unitVector(direction),world,base);
 else colour=vec4(base,retroLit(normalize(direction),data[9],data[7].xy));
 owner=uint(data[8].w);
 }`,
    wgsl: `${skinned ? skinWGSL : ''}
 ${retroWGSL}
 ${modernWGSL}
 @group(0) @binding(1) var image:texture_2d<f32>;
 @group(0) @binding(2) var filtering:sampler;
 struct Vertex{@builtin(position) position:vec4f,@location(0) direction:vec3f,@location(1) uv:vec2f,@location(2) factor:vec3f,@location(3) world:vec3f}
 @vertex fn vertex(${skinned ? skinInputs : ''}@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) uv:vec2f,@location(3) factor:vec3f)->Vertex{
 ${skinned ? 'let skin=skinMatrix(joints,weights);' : ''}
 return Vertex(data.transform*${skinned ? 'skin*' : ''}vec4f(position,1.),
 ${skinned ? 'normalize((skin*vec4f(normal,0.)).xyz)' : '(data.normals*vec4f(normal,0.)).xyz'},uv,factor,(data.world*${skinned ? 'skin*' : ''}vec4f(position,1.)).xyz);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(point:Vertex)->Result{
 let base=data.colour.rgb*point.factor*textureSample(image,filtering,point.uv).rgb;
 if(data.mode==1u){return Result(modernLit(unitVector(point.direction),point.world,base),u32(data.colour.w));}
 let lit=retroLit(normalize(point.direction),data.light,data.normals[3].xy);
 return Result(vec4f(base,lit),u32(data.colour.w));
 }`,
  }
}
const program = source(false),
  animated = source(true)
export function meshSurface3D(backend: GraphicsBackend3D) {
  const white = backend.createTexture({ width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) })
  const surface: Surface3D = {
    name: 'mesh',
    program: backend.createProgram(program),
    prepare(input) {
      const vertices = new Float32Array((input.length / 6) * 11)
      for (let start = 0; start < input.length; start += 6) {
        const offset = (start / 6) * 11
        vertices.set(input.subarray(start, start + 6), offset)
        vertices.fill(1, offset + 8, offset + 11)
      }
      return backend.createGeometry({ vertices, texture: white })
    },
    draw: place3D,
  }
  async function prepareModel(model: Model3D, file: string, skin?: Skin3D) {
    const prepared = []
    const textures = new Map<number, typeof white>()
    for (const [index, mesh] of model.meshes.entries()) {
      const image = mesh.material.texture
      let texture = white
      if (image) {
        const slot = image.index
        const cached = textures.get(slot)
        if (cached) texture = cached
        else {
          const blob = new Blob([new Uint8Array(image.bytes)], { type: image.mimeType })
          // Keep only one decoded bitmap alive at a time.
          // oxlint-disable-next-line no-await-in-loop
          const bitmap = await createImageBitmap(blob, {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          }).catch(() => {
            throw new Error(file + ' has a damaged texture. Embed a PNG or JPEG image.')
          })
          try {
            const { width, height } = bitmap
            const context = new OffscreenCanvas(width, height).getContext('2d')!
            context.drawImage(bitmap, 0, 0)
            const bytes = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)
            texture = backend.createTexture({ width, height, bytes, wrapS: image.wrapS, wrapT: image.wrapT })
            textures.set(slot, texture)
          } finally {
            bitmap.close()
          }
        }
      }
      prepared.push(
        backend.createGeometry({
          vertices: vertices3D(mesh),
          texture,
          ...(skin && {
            skin: attributes3D(skin.primitives[index]!, mesh.indices),
            program: backend.createProgram(animated),
          }),
        }),
      )
    }
    return prepared
  }
  return { ...surface, prepareModel }
}
