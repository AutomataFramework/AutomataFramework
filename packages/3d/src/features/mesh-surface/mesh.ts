import { retroGLSL, retroWGSL } from '../light-shaders/retro.ts'
import { skinGLSL, skinWGSL, skinInputs, attributes3D } from '../skin-shaders/skin.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import { type Model3D, vertices3D } from '../gltf-meshes/model.ts'
import { type Surface3D, place3D } from '../surfaces/surfaces.ts'
import { type GraphicsBackend3D, type ProgramSource3D } from '../backend/backend.ts'

function source(skinned: boolean, fading = false): ProgramSource3D {
  return {
    ...(fading ? {} : { faded: source(skinned, true) }),
    skinned,
    pass: 'mesh',
    vertex: `invariant gl_Position;
${skinned ? skinGLSL : ''}
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 uniform vec4 data[10];
 layout(location=2) in vec2 coordinates;
 layout(location=3) in vec3 tint;
 out vec2 uv; out vec3 factor;
 out vec3 direction;
 void main(){
 ${skinned ? 'mat4 skin=skinMatrix(joints,weights);' : ''}
 uv=coordinates;factor=tint;
 gl_Position=mat4(data[0],data[1],data[2],data[3])*${skinned ? 'skin*' : ''}vec4(position,1.);
 direction=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*${skinned ? 'normalize(mat3(skin)*normal)' : 'normal'};
 }`,
    fragment: `${fading ? 'uniform highp sampler2D sceneDepth;' : ''}

 uniform vec4 data[10];
 uniform sampler2D image; in vec2 uv; in vec3 factor;
 ${retroGLSL}
 in vec3 direction;
 layout(location=0) out vec4 colour;
 layout(location=1) out uint owner;
 void main(){
 ${fading ? 'if(gl_FragCoord.z>=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).r) discard;' : ''}
 float lit=retroLit(normalize(direction),data[9],data[7].xy);
 colour=vec4(data[8].rgb*factor*texture(image,uv).rgb,lit);
 owner=uint(data[8].w);
 }`,
    wgsl: `${skinned ? skinWGSL : ''}
 ${retroWGSL}
 struct Draw{transform:mat4x4f,normals:mat4x4f,colour:vec4f,light:vec4f}
 @group(0) @binding(0) var<uniform> data:Draw;
 @group(0) @binding(1) var image:texture_2d<f32>;
 @group(0) @binding(2) var filtering:sampler;
 struct Vertex{@invariant @builtin(position) position:vec4f,@location(0) direction:vec3f,@location(1) uv:vec2f,@location(2) factor:vec3f}
 @vertex fn vertex(${skinned ? skinInputs : ''}@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) uv:vec2f,@location(3) factor:vec3f)->Vertex{
 ${skinned ? 'let skin=skinMatrix(joints,weights);' : ''}
 return Vertex(data.transform*${skinned ? 'skin*' : ''}vec4f(position,1.),
 ${skinned ? 'normalize((skin*vec4f(normal,0.)).xyz)' : '(data.normals*vec4f(normal,0.)).xyz'},uv,factor);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 ${fading ? '@group(0) @binding(4) var sceneDepth:texture_depth_2d;' : ''}
 @fragment fn fragment(point:Vertex)->Result{
 ${fading ? 'if(point.position.z>=textureLoad(sceneDepth,vec2i(point.position.xy),0)){discard;}' : ''}
 let lit=retroLit(normalize(point.direction),data.light,data.normals[3].xy);
 return Result(vec4f(data.colour.rgb*point.factor*textureSample(image,filtering,point.uv).rgb,lit),u32(data.colour.w));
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

export const animatedMesh3D = animated
export function meshVertices3D({
  positions,
  normals,
  uvs,
  colors,
  indices,
}: {
  positions: Float32Array
  normals: Float32Array
  uvs?: Float32Array
  colors?: Uint8Array
  indices?: Uint32Array
}) {
  const count = indices?.length ?? positions.length / 3
  const vertices = new Float32Array(count * 11)
  for (let corner = 0; corner < count; corner++) {
    const point = indices?.[corner] ?? corner
    const start = corner * 11
    vertices.set(positions.subarray(point * 3, point * 3 + 3), start)
    vertices.set(normals.subarray(point * 3, point * 3 + 3), start + 3)
    if (uvs) vertices.set(uvs.subarray(point * 2, point * 2 + 2), start + 6)
    for (let channel = 0; channel < 3; channel++)
      vertices[start + 8 + channel] = (colors?.[point * 4 + channel] ?? 255) / 255
  }
  return vertices
}
