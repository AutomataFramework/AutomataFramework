import { gradeGLSL, gradeWGSL } from '../atmosphere/atmosphere.ts'
import { scene3D, sceneVertexWGSL, resultGLSL, type Shader3D } from '../scene-shaders/scene.ts'

// Blending leaves the integer attachment and depth untouched, including at cutout edges.
export const decal3D: Shader3D = {
  layout: scene3D.layout,
  vertex: scene3D.vertex,
  fragment: `${resultGLSL}
 in vec2 uv; in vec4 light; in vec3 world; in vec3 axis; flat in vec4 info;
 ${gradeGLSL}
 void main(){
   vec4 ink=texture(picture,vec2(uv.x,1.-uv.y));
   if(ink.a<0.08||dot(axis,d[18].xyz-world)<0.)discard;
   vec3 lit=ink.rgb*illuminate(world,axis,light.rgb,light.w);
   colour=vec4(grade(lit,world),ink.a*d[4].a);
   owner=uint(info.z);
 }`,
  wgsl: `${sceneVertexWGSL}${gradeWGSL}
 @fragment fn fragment(point:Point)->Result{
   let ink=textureSample(picture,filtering,vec2f(point.uv.x,1.-point.uv.y));
   let lit=ink.rgb*illuminate(point.world,point.axis,point.light.rgb,point.light.w);
   if(ink.a<0.08||dot(point.axis,d[18].xyz-point.world)<0.){discard;}
   return Result(vec4f(grade(lit,point.world),ink.a*d[4].a),u32(point.info.z));
 }`,
}
