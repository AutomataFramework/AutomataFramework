import { materialGLSL, materialWGSL } from '../material-shaders/material.ts'
import { sceneLayout3D, type Layout3D, type Vertices3D, type Pixels3D } from '../geometry/resources.ts'
import type { TextureSource3D } from '@automataframework/3d'

export type Shader3D = { layout: Layout3D; vertex: string; fragment: string; wgsl: string }
export type Command3D = {
  shader: Shader3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: Pixels3D | undefined
  blend: boolean
}
// 20 vectors of draw data, then 64 joints of three rows each.
export const uniforms3D = () => new Float32Array(212 * 4)
export const headerGLSL = `
uniform highp vec4 d[212];
uniform highp sampler2D picture;
uniform highp sampler2D offsets;
`
export const resultGLSL = `
layout(location=0) out vec4 colour;
layout(location=1) out uint owner;`
export const headerWGSL = `
@group(0) @binding(0) var<uniform> d:array<vec4f,212>;
@group(0) @binding(1) var picture:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var offsets:texture_2d<f32>;
struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
`
export const scene3D: Shader3D = {
  layout: sceneLayout3D,
  vertex: `
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 tangent;
 layout(location=3) in vec2 metres;
 layout(location=4) in vec3 sky;
 layout(location=5) in vec3 ids;
 out vec2 uv; out vec3 light; flat out vec4 info;
 void main(){
   gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(position,1.);
   vec3 bent=vec3(sky.yz,1.-abs(sky.y)-abs(sky.z));
   bent.xy-=mix(vec2(-1),vec2(1),greaterThanEqual(bent.xy,vec2(0)))*max(0.,-bent.z);
   vec3 sun=normalize(vec3(-0.58,0.76,0.45));
   float key=max(0.,dot(normal,sun))*(0.86+0.14*abs(dot(tangent,sun)));
   vec3 hemi=mix(vec3(0.76,0.56,0.44),vec3(0.78,0.87,1.),normalize(bent).y*0.5+0.5);
   light=d[6].rgb*(vec3(0.27,0.23,0.21)+hemi*(0.2+0.46*sky.x)+key*vec3(0.43,0.37,0.28)*(0.25+0.75*sky.x));
   info=vec4(ids,0.); uv=metres;
 }`,
  fragment: `${resultGLSL}
 in vec2 uv; in vec3 light; flat in vec4 info;
 ${materialGLSL}
 void main(){
   vec3 base=mix(d[4].rgb,texture(picture,uv).rgb,d[5].w);
   colour=vec4(surface(uv,base,info,d[5],light),d[4].a);
   owner=uint(info.z);
 }`,
  wgsl: `
 ${materialWGSL}
 struct Point{@builtin(position) position:vec4f,@location(0) uv:vec2f,@location(1) light:vec3f,@location(2) @interpolate(flat) info:vec4f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) tangent:vec3f,
 @location(3) metres:vec2f,@location(4) sky:vec3f,@location(5) ids:vec3f)->Point{
   let clip=mat4x4f(d[0],d[1],d[2],d[3])*vec4f(position,1.);
   let z=1.-abs(sky.y)-abs(sky.z);
   let bent=vec3f(sky.yz-select(vec2f(-1),vec2f(1),sky.yz>=vec2f(0))*max(0.,-z),z);
   let sun=normalize(vec3f(-0.58,0.76,0.45));
   let key=max(0.,dot(normal,sun))*(0.86+0.14*abs(dot(tangent,sun)));
   let hemi=mix(vec3f(0.76,0.56,0.44),vec3f(0.78,0.87,1.),normalize(bent).y*0.5+0.5);
   let light=d[6].rgb*(vec3f(0.27,0.23,0.21)+hemi*(0.2+0.46*sky.x)+key*vec3f(0.43,0.37,0.28)*(0.25+0.75*sky.x));
   return Point(clip,metres,light,vec4f(ids,0.));
 }
 @fragment fn fragment(point:Point)->Result{
   let base=mix(d[4].rgb,textureSample(picture,filtering,point.uv).rgb,d[5].w);
   return Result(vec4f(surface(point.uv,base,point.info,d[5],point.light),d[4].a),u32(point.info.z));
 }`,
}
