import type { Skin3D } from '../gltf-skins/read.ts'

export function attributes3D({ joints, weights }: Skin3D['primitives'][number], indices?: number[]) {
  const data = new Float32Array((indices?.length ?? joints.length / 4) * 8)
  const integers = new Uint32Array(data.buffer)
  for (let point = 0; point < data.length / 8; point++) {
    const source = (indices?.[point] ?? point) * 4
    for (let channel = 0; channel < 4; channel++) {
      integers[point * 8 + channel] = joints[source + channel]!
      data[point * 8 + 4 + channel] = weights[source + channel]!
    }
  }
  return data
}
export const skinGLSL = `
 layout(location=6) in uvec4 joints;
 layout(location=7) in vec4 weights;
 uniform vec4 jointRows[192];
 mat4 skinMatrix(uvec4 indices,vec4 influence){
 mat4 rows=mat4(0.);
 for(int i=0;i<4;i++){
 int start=int(indices[i])*3;
 for(int row=0;row<3;row++) rows[row]+=jointRows[start+row]*influence[i];
 }
 rows[3].w=1.;
 return transpose(rows);
 }`
export const skinWGSL = `
 @group(0) @binding(3) var<uniform> jointRows:array<vec4f,192>;
 fn skinMatrix(joints:vec4u,weights:vec4f)->mat4x4f{
 var rows:mat4x4f;
 for(var i=0u;i<4u;i++){
 let start=joints[i]*3u;
 for(var row=0u;row<3u;row++){rows[row]+=jointRows[start+row]*weights[i];}
 }
 rows[3].w=1.;
 return transpose(rows);
 }`
export const skinInputs = '@location(6) joints:vec4u,@location(7) weights:vec4f,'
