import { lightingGLSL, lightingWGSL } from './sun.ts'
// A four-by-four Bayer threshold, shared by scene surfaces, meshes and splats.
// Draw vector 9.z stores the fraction removed, zero outside a dithered fade.
const thresholds = '0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5'
export const headerGLSL = `
uniform highp vec4 d[216];
uniform highp sampler2D offsets;
`
export const fragmentGLSL = `
uniform highp sampler2D picture;
uniform highp vec4 drawData[20];
#define d drawData
${lightingGLSL}
bool faded(){
  if(d[9].z<=0.)return false;
  const int table[16]=int[16](${thresholds});
  ivec2 cell=ivec2(gl_FragCoord.xy)&3;
  return d[9].z*16.>float(table[cell.x+cell.y*4])+0.5;
}
`
export const resultGLSL = `
layout(location=0) out vec4 colour;
layout(location=1) out uint owner;`
export const headerWGSL = `
@group(0) @binding(0) var<uniform> d:array<vec4f,216>;
@group(0) @binding(1) var picture:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var offsets:texture_2d<f32>;
${lightingWGSL}
fn faded(pixel:vec4f)->bool{
  if(d[9].z<=0.){return false;}
  let table=array<i32,16>(${thresholds});
  let cell=vec2u(pixel.xy)%vec2u(4);
  return d[9].z*16.>f32(table[cell.x+cell.y*4])+0.5;
}
struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
`
