import { type Model3D, vertices3D } from '../gltf-meshes/model.ts'
import { clamp, normalize3D } from '@automataframework/core'
import { type Surface3D, channels3D } from '../surfaces/surfaces.ts'
import { type GraphicsBackend3D, type ProgramSource3D } from '../backend/backend.ts'
import { compose3D, multiply3D } from '../maths/matrix.ts'

const program: ProgramSource3D = {
  pass: 'mesh',
  vertex: `
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 uniform vec4 data[10];
 layout(location=2) in vec2 coordinates;
 layout(location=3) in vec3 tint;
 out vec2 uv; out vec3 factor;
 out vec3 direction;
 void main(){
 uv=coordinates;factor=tint;
 gl_Position=mat4(data[0],data[1],data[2],data[3])*vec4(position,1.);
 direction=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*normal;
 }`,
  fragment: `
 uniform vec4 data[10];
 uniform sampler2D image; in vec2 uv; in vec3 factor;
 in vec3 direction;
 layout(location=0) out vec4 colour;
 layout(location=1) out uint owner;
 void main(){
 vec4 light=data[9];
 float lit=light.w+(1.-light.w)*max(dot(normalize(direction),light.xyz),0.);
 colour=vec4(data[8].rgb*factor*texture(image,uv).rgb,lit);
 owner=uint(data[8].w);
 }`,
  wgsl: `
 struct Draw{transform:mat4x4f,normals:mat4x4f,colour:vec4f,light:vec4f}
 @group(0) @binding(0) var<uniform> data:Draw;
 @group(0) @binding(1) var image:texture_2d<f32>;
 @group(0) @binding(2) var filtering:sampler;
 struct Vertex{@builtin(position) position:vec4f,@location(0) direction:vec3f,@location(1) uv:vec2f,@location(2) factor:vec3f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) uv:vec2f,@location(3) factor:vec3f)->Vertex{
 return Vertex(data.transform*vec4f(position,1.),(data.normals*vec4f(normal,0.)).xyz,uv,factor);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(point:Vertex)->Result{
 let light=data.light;
 let lit=light.w+(1.-light.w)*max(dot(normalize(point.direction),light.xyz),0.);
 return Result(vec4f(data.colour.rgb*point.factor*textureSample(image,filtering,point.uv).rgb,lit),u32(data.colour.w));
 }`,
}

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
    draw({ uniforms }, { position3D, rotation3D, scale3D, color = '#ffffff', owner }, projection, light, order) {
      const model = compose3D(position3D, rotation3D, scale3D, uniforms.subarray(16, 32))
      multiply3D(projection, model, uniforms)
      // Inverse transpose for rotation times independent axis scales.
      if (scale3D) {
        for (const [column, scale] of [scale3D.x, scale3D.y, scale3D.z].entries()) {
          for (let row = 0; row < 3; row++) {
            const index = column * 4 + row
            model[index] = model[index]! / (scale * scale || 1)
          }
        }
      }
      uniforms.set(channels3D(color), 32)
      uniforms[35] = clamp(owner ?? order, 1, 65535)
      const { x, y, z } = normalize3D(light.sunDirection3D)
      uniforms.set([x, y, z, light.ambient], 36)
    },
  }
  async function prepareModel(model: Model3D, file: string) {
    const prepared = []
    const textures = new Map<number, typeof white>()
    for (const mesh of model.meshes) {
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
      prepared.push(backend.createGeometry({ vertices: vertices3D(mesh), texture }))
    }
    return prepared
  }
  return { ...surface, prepareModel }
}
