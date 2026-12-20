import { clamp, normalize3D } from '@automataframework/core'
import { type Surface3D, channels3D } from '../surfaces/surfaces.ts'
import { type GraphicsBackend3D, type ProgramSource3D } from '../backend/backend.ts'
import { compose3D, multiply3D } from '../maths/matrix.ts'

const mesh: ProgramSource3D = {
  pass: 'mesh',
  vertex: `
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 uniform vec4 data[10];
 out vec3 direction;
 void main(){
 gl_Position=mat4(data[0],data[1],data[2],data[3])*vec4(position,1.);
 direction=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*normal;
 }`,
  fragment: `
 uniform vec4 data[10];
 in vec3 direction;
 layout(location=0) out vec4 colour;
 layout(location=1) out uint owner;
 void main(){
 vec4 light=data[9];
 float lit=light.w+(1.-light.w)*max(dot(normalize(direction),light.xyz),0.);
 colour=vec4(data[8].rgb,lit);
 owner=uint(data[8].w);
 }`,
  wgsl: `
 struct Draw{transform:mat4x4f,normals:mat4x4f,colour:vec4f,light:vec4f}
 @group(0) @binding(0) var<uniform> data:Draw;
 struct Vertex{@builtin(position) position:vec4f,@location(0) direction:vec3f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f)->Vertex{
 return Vertex(data.transform*vec4f(position,1.),(data.normals*vec4f(normal,0.)).xyz);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(point:Vertex)->Result{
 let light=data.light;
 let lit=light.w+(1.-light.w)*max(dot(normalize(point.direction),light.xyz),0.);
 return Result(vec4f(data.colour.rgb,lit),u32(data.colour.w));
 }`,
}

export function meshSurface3D(backend: GraphicsBackend3D): Surface3D {
  return {
    name: 'mesh',
    program: backend.createProgram(mesh),
    prepare: (vertices) => backend.createGeometry({ vertices }),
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
}
