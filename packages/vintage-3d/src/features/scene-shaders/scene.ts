import { gradeGLSL, gradeWGSL } from '../atmosphere/atmosphere.ts'
import { finishGLSL, finishWGSL } from '../reflections/finish.ts'
import { resultGLSL } from '../sun-shadow/headers.ts'
import { materialGLSL, materialWGSL } from '../material-shaders/material.ts'
import { sceneLayout3D, type Vertices3D, type Pixels3D } from '../geometry/resources.ts'
import type { BoneRows3D, TextureSource3D } from '@automataframework/3d'
import type { Shader3D } from '../sun-shadow/pass.ts'
export { resultGLSL, type Shader3D }
export type Command3D = {
  unlit?: boolean
  environment?: Pixels3D | undefined
  nearest?: boolean
  shader: Shader3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: Pixels3D | undefined
  rows?: BoneRows3D
  figure?: boolean
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
export const uniforms3D = () => new Float32Array(24 * 4)
export const sceneVertexWGSL = ` struct Point{@builtin(position) position:vec4f,@location(0) uv:vec2f,@location(1) light:vec4f,@location(3) world:vec3f,@location(4) axis:vec3f,@location(5) along:vec3f,@location(2) @interpolate(flat) info:vec4f}
 @vertex fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) tangent:vec3f,
 @location(3) metres:vec2f,@location(4) sky:vec3f,@location(5) ids:vec3f)->Point{
   let clip=mat4x4f(d[0],d[1],d[2],d[3])*vec4f(position,1.);
   let z=1.-abs(sky.y)-abs(sky.z);
   let bent=vec3f(sky.yz-select(vec2f(-1),vec2f(1),sky.yz>=vec2f(0))*max(0.,-z),z);
   let hemi=mix(vec3f(0.76,0.56,0.44),vec3f(0.78,0.87,1.),normalize(bent).y*0.5+0.5);
   let light=d[6].rgb*(vec3f(0.27,0.23,0.21)+hemi*(0.2+0.46*sky.x));
   return Point(clip,metres,vec4f(light,0.25+0.75*sky.x),position,normal,tangent,vec4f(ids,0.));
 }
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
 out vec2 uv; out vec4 light; out vec3 world; out vec3 axis; out vec3 along; flat out vec4 info;
 void main(){
   gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(position,1.);
   vec3 bent=vec3(sky.yz,1.-abs(sky.y)-abs(sky.z));
   bent.xy-=mix(vec2(-1),vec2(1),greaterThanEqual(bent.xy,vec2(0)))*max(0.,-bent.z);
   world=position; axis=normal; along=tangent;
   vec3 hemi=mix(vec3(0.76,0.56,0.44),vec3(0.78,0.87,1.),normalize(bent).y*0.5+0.5);
   light=vec4(d[6].rgb*(vec3(0.27,0.23,0.21)+hemi*(0.2+0.46*sky.x)),0.25+0.75*sky.x);
   info=vec4(ids,0.); uv=metres;
 }`,
  fragment: `${resultGLSL}
 in vec2 uv; in vec4 light; in vec3 world; in vec3 axis; in vec3 along; flat in vec4 info;
 ${materialGLSL}${gradeGLSL}${finishGLSL}
 void main(){
   vec3 base=mix(d[4].rgb,texture(picture,uv).rgb,d[5].w);
   float footprint=length(fwidth(uv));
   vec3 normal=perturbNormalTan(axis,along,uv,footprint);
   vec3 lit=surface(uv,base,info,d[5],illuminate(world,normal,light.rgb,light.w));
   if(faded()||(dot(axis,d[18].xyz-world)<0.&&d[4].a==1.))discard;
   vec4 finishColour=finishSurface(lit,world,normal,uv,info.x,footprint);
   colour=vec4(grade(finishColour.rgb,world),finishColour.a);
   owner=uint(info.z);
 }`,
  wgsl: `
 ${materialWGSL}${gradeWGSL}${finishWGSL}
${sceneVertexWGSL}
 @fragment fn fragment(point:Point)->Result{
   let base=mix(d[4].rgb,textureSample(picture,filtering,point.uv).rgb,d[5].w);
   let footprint=length(fwidth(point.uv));
   let normal=perturbNormalTan(point.axis,point.along,point.uv,footprint);
   let lit=surface(point.uv,base,point.info,d[5],illuminate(point.world,normal,point.light.rgb,point.light.w));
   if(faded(point.position)||(dot(point.axis,d[18].xyz-point.world)<0.&&d[4].a==1.)){discard;}
   let finishColour=finishSurface(lit,point.world,normal,point.uv,point.info.x,footprint);
   return Result(vec4f(grade(finishColour.rgb,point.world),finishColour.a),u32(point.info.z));
 }`,
}
export function countDraw3D(counts: { triangles: number; drawCalls: number }, command: Command3D) {
  const { vertices, shader } = command
  const { layout } = shader
  const count = vertices.length / layout.widths.reduce((sum, width) => sum + width, 0)
  counts.triangles += layout.instances ? count * 2 : count / 3
  counts.drawCalls++
}
